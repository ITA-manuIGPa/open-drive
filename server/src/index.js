import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Assicuriamoci che esista la cartella uploads
const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({ dest: UPLOAD_DIR });

// Middleware per creare un utente di default se non esiste
app.use(async (req, res, next) => {
  try {
    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: { email: 'user@opendrive.com', name: 'Utente Principale' }
      });
    }
    req.userId = user.id;
    next();
  } catch (err) {
    console.error("Errore utente default:", err);
    next();
  }
});

// 1. GET /api/files - Lista file e cartelle (con supporto parentId e ricerca)
app.get('/api/files', async (req, res) => {
  try {
    const { parentId, search } = req.query;

    let where = { userId: req.userId };

    if (search) {
      where.name = { contains: search }; // SQLite è case-insensitive di default su LIKE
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

// 3. POST /api/files/upload - Carica un file
app.post('/api/files/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Nessun file caricato" });

    const { parentId } = req.body;
    const { originalname, mimetype, size, path: filePath } = req.file;

    const newFile = await prisma.file.create({
      data: {
        name: originalname,
        isFolder: false,
        mimeType: mimetype,
        size: size,
        path: filePath,
        parentId: parentId && parentId !== 'null' && parentId !== '' ? parentId : null,
        userId: req.userId
      }
    });

    res.json(newFile);
  } catch (error) {
    console.error("Errore upload file:", error);
    res.status(500).json({ error: error.message });
  }
});

// 4. GET /api/files/:id/download - Scarica il file
app.get('/api/files/:id/download', async (req, res) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file || file.isFolder) return res.status(404).json({ error: "File non trovato" });

    if (!fs.existsSync(file.path)) {
      return res.status(404).json({ error: "File fisico non trovato sul server" });
    }

    res.download(file.path, file.name);
  } catch (error) {
    console.error("Errore download:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5. DELETE /api/files/:id - Elimina file o cartella
app.delete('/api/files/:id', async (req, res) => {
  try {
    const fileId = req.params.id;

    // Funzione ricorsiva per eliminare file e contenuti delle cartelle
    const deleteRecursive = async (id) => {
      const item = await prisma.file.findUnique({ where: { id }, include: { children: true } });
      if (!item) return;

      if (item.isFolder) {
        for (const child of item.children) {
          await deleteRecursive(child.id);
        }
      } else if (item.path && fs.existsSync(item.path)) {
        try { fs.unlinkSync(item.path); } catch(e) {}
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
