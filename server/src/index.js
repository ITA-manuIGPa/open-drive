import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';
import { ensureBucket, putObject, createSignedUrl, removeObject, storageEnabled } from './storage.js';
import {
  authConfigured, checkCredentials, createToken, verifyToken, extractToken,
  throttle, registerFailure, clearFailures, OWNER_EMAIL, OWNER_NAME,
} from './auth.js';

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1); // Render/Fly terminatese TLS: serve per l'IP reale

const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json());

// Multer tiene il file solo in memoria: viene poi spedito su storage cloud.
// Nessun file su disco => nessun dato effimero perso al riavvio del server.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 * 1024 } });

const storageKey = (id, name) => `${id}/${name}`;

// In produzione il sito vive su GitHub Pages (https) e il server altrove: sono
// due domini diversi, quindi il cookie DEVE essere SameSite=None + Secure.
// In locale (http://localhost) lo stesso cookie verrebbe rifiutato dal browser,
// percio' li spengo solo quando non c'e' HTTPS.
const cookieOpts = (maxAgeMs, isSecure = true) => ({
  httpOnly: true,
  sameSite: isSecure ? 'none' : 'lax',
  secure: isSecure,
  maxAge: maxAgeMs,
  path: '/',
});

function readToken(req) {
  return extractToken(req);
}

// ---------------------------------------------------------------------------
// API DI AUTENTICAZIONE
// ---------------------------------------------------------------------------

// 0a. POST /api/auth/login - L'unico modo per entrare. Solo il proprietario.
app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'sconosciuto';
  const gate = throttle(ip);

  if (gate.blocked) {
    const minuti = Math.ceil(gate.retryInMs / 60000);
    return res.status(429).json({ error: `Troppi tentativi. Riprova tra ${minuti} minuti.` });
  }

  if (!authConfigured) {
    return res.status(503).json({ error: "Accesso non configurato sul server (AUTH_EMAIL / AUTH_PASSWORD mancanti)." });
  }

  const { email, password } = req.body || {};
  if (!checkCredentials(email, password)) {
    registerFailure(ip);
    // Messaggio volutamente identico per email e password errate.
    return res.status(401).json({ error: "Email o password non validi." });
  }

  clearFailures(ip);
  const token = createToken();
  // Il browser inviera' il cookie anche in cross-site: niente token nel JS.
  res.cookie('od_token', token, cookieOpts(1000 * 60 * 60 * 24 * 30, req.secure));
  // Il token viene restituito anche nel body: serve al client per firmare le
  // richieste quando il cookie non puo' viaggiare (es. download via query).
  res.json({ token, name: OWNER_NAME(), email: OWNER_EMAIL() });
});

// 0b. POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('od_token', cookieOpts(0, req.secure));
  res.json({ success: true });
});

// 0c. GET /api/auth/me - Il client lo usa all'avvio per capire se e' gia' dentro.
app.get('/api/auth/me', (req, res) => {
  const session = verifyToken(readToken(req));
  if (!session) return res.status(401).json({ error: "Non autenticato" });
  res.json({ name: session.name, email: session.email });
});

// ---------------------------------------------------------------------------
// CANCELLLO: tutto cio' che segue richiede un login valido.
// ---------------------------------------------------------------------------
app.use('/api', (req, res, next) => {
  if (req.path.startsWith('/auth/')) return next();

  const session = verifyToken(readToken(req));
  if (!session) {
    return res.status(401).json({ error: "Accesso richiesto: effettua il login." });
  }
  req.session = session;
  next();
});

// Associa la sessione al record utente nel DB (creato al primo bisogno).
app.use('/api', async (req, res, next) => {
  try {
    let user = await prisma.user.findUnique({ where: { email: req.session.email } });
    if (!user) {
      user = await prisma.user.create({
        data: { email: req.session.email, name: req.session.name }
      });
    }
    req.userId = user.id;
    next();
  } catch (err) {
    console.error("Errore caricamento utente:", err);
    res.status(503).json({ error: "Database non raggiungibile. Controlla DATABASE_URL." });
  }
});

// 1. GET /api/files - Lista file e cartelle (con supporto parentId e ricerca)
app.get('/api/files', async (req, res) => {
  try {
    const { parentId, search } = req.query;

    let where = { userId: req.userId };

    if (search) {
      // Postgres distingue maiuscole/minuscole: serve mode:'insensitive'.
      where.name = { contains: search, mode: 'insensitive' };
    } else if (parentId === 'null' || parentId === '' || parentId === undefined) {
      where.parentId = null;
    } else {
      where.parentId = parentId;
    }

    const files = await prisma.file.findMany({
      where,
      orderBy: [{ isFolder: 'desc' }, { name: 'asc' }]
    });

    res.json(files);
  } catch (error) {
    console.error("Errore GET /api/files:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2. POST /api/folders - Crea una nuova cartella
app.post('/api/folders', async (req, res) => {
  try {
    const { name, parentId } = req.body;
    if (!name) return res.status(400).json({ error: "Nome cartella obbligatorio" });

    const folder = await prisma.file.create({
      data: {
        name,
        isFolder: true,
        parentId: parentId || null,
        userId: req.userId
      }
    });

    res.json(folder);
  } catch (error) {
    console.error("Errore POST /api/folders:", error);
    res.status(500).json({ error: error.message });
  }
});

// 3. POST /api/files/upload - Carica un file su Supabase Storage
app.post('/api/files/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Nessun file caricato" });
    if (!storageEnabled) {
      return res.status(500).json({ error: "Storage non configurato: impostare SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY" });
    }

    const { parentId } = req.body;
    const { originalname, mimetype, size, buffer } = req.file;

    // Creiamo prima il record per avere l'ID, poi carichiamo il binario.
    const newFile = await prisma.file.create({
      data: {
        name: originalname,
        isFolder: false,
        mimeType: mimetype,
        size: size,
        path: null,
        parentId: parentId && parentId !== 'null' && parentId !== '' ? parentId : null,
        userId: req.userId
      }
    });

    try {
      newFile.path = await putObject(storageKey(newFile.id, originalname), buffer, mimetype);
      await prisma.file.update({ where: { id: newFile.id }, data: { path: newFile.path } });
    } catch (storageError) {
      await prisma.file.delete({ where: { id: newFile.id } });
      throw storageError;
    }

    res.json(newFile);
  } catch (error) {
    console.error("Errore upload file:", error);
    res.status(500).json({ error: error.message });
  }
});

// 4. GET /api/files/:id/download - Redirect a un URL firmato dello storage
//    Il middleware di autenticazione copre anche questa rotta: se non sei
//    dentro, non arrivi fin qui.
app.get('/api/files/:id/download', async (req, res) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    // Filtriamo per userId: un ID altrui non deve essere scaricabile.
    if (!file || file.isFolder || file.userId !== req.userId) {
      return res.status(404).json({ error: "File non trovato" });
    }
    if (!file.path) return res.status(404).json({ error: "Il file non ha un contenuto salvato" });

    const url = await createSignedUrl(file.path, 120);
    return res.redirect(url);
  } catch (error) {
    console.error("Errore download:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5. DELETE /api/files/:id - Elimina file o cartella (con cleanup storage)
app.delete('/api/files/:id', async (req, res) => {
  try {
    const fileId = req.params.id;

    const deleteRecursive = async (id) => {
      const item = await prisma.file.findUnique({ where: { id }, include: { children: true } });
      // Proteggiamo anche dai ID che non appartengono all'utente loggato.
      if (!item || item.userId !== req.userId) return;

      if (item.isFolder) {
        for (const child of item.children) {
          await deleteRecursive(child.id);
        }
      } else if (item.path) {
        await removeObject(item.path).catch(err => console.error("Errore storage delete:", err));
      }

      await prisma.file.delete({ where: { id } });
    };

    await deleteRecursive(fileId);
    res.json({ success: true });
  } catch (error) {
    console.error("Errore delete:", error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server OpenDrive avviato su http://localhost:${PORT}`);
});
