import 'dotenv/config';
import crypto from 'crypto';

/**
 * Autenticazione a utente singolo per OpenDrive.
 *
 * Il sito e' privato: esiste UN SOLO account, definito dalle variabili
 * d'ambiente AUTH_EMAIL / AUTH_PASSWORD. Chiunque non le conosca resta fuori.
 *
 * Nessun database coinvolto nel login => la pagina di accesso funziona anche
 * prima che il DB sia collegato, e un attaccante non puo' enumerare utenti.
 *
 * Nessun dipendente esterno: il token e' firmato con HMAC-SHA256 di Node.
 */

const EMAIL = (process.env.AUTH_EMAIL || '').trim().toLowerCase();
const PASSWORD = process.env.AUTH_PASSWORD || '';
const NAME = process.env.AUTH_NAME || 'Io';

// Durata del login: 30 giorni, cosi' da non dover rimettere la password
// ogni volta che apri il sito dal telefono.
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;

// Segreto per firmare i token. Se non lo imposti, ripieghiamo su un valore
// derivato dal DATABASE_URL (e' un segreto a tutti gli effetti); se manca
// anche quello, generiamo un segreto temporaneo: i login saltano ad ogni riavvio.
function resolveSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.DATABASE_URL) return `derived:${process.env.DATABASE_URL}`;
  console.warn(
    '⚠  AUTH_SECRET non impostato: verra' +
    ' usato un segreto casuale e le sessioni scadranno ad ogni riavvio del server.'
  );
  return crypto.randomBytes(32).toString('hex');
}

const SECRET = resolveSecret();

/** Configurato = presente sia email sia password. */
export const authConfigured = Boolean(EMAIL && PASSWORD);

if (!authConfigured) {
  console.warn(
    '⚠  Credenziali mancanti: imposta AUTH_EMAIL e AUTH_PASSWORD in server/.env, ' +
    'altrimenti nessun potra' + ' fare accesso.'
  );
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function sign(payloadB64) {
  return crypto.createHmac('sha256', SECRET).update(payloadB64).digest('base64url');
}

/** Crea un token firmato per l'utente proprietario. */
export function createToken() {
  const payload = b64url(JSON.stringify({ e: EMAIL, n: NAME, exp: Date.now() + TOKEN_TTL_MS }));
  return `${payload}.${sign(payload)}`;
}

/** Verifica firma e scadenza. Restituisce { email, name } oppure null. */
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;

  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);

  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data || typeof data.exp !== 'number' || data.exp < Date.now()) return null;

  return { email: data.e, name: data.n };
}

/**
 * Confronto credenziali a tempo costante: non rivela se l'errore era
 * l'email o la password, e non lascia capire la lunghezza dal tempo di risposta.
 */
export function checkCredentials(email, password) {
  if (!authConfigured) return false;

  const givenEmail = String(email || '').trim().toLowerCase();
  const givenPass = String(password || '');

  const emailOk = equalsConstantTime(givenEmail, EMAIL);
  const passOk = equalsConstantTime(givenPass, PASSWORD);

  return emailOk && passOk;
}

function equalsConstantTime(given, expected) {
  const g = Buffer.from(given);
  const e = Buffer.from(expected);
  // Ridimensioniamo a una lunghezza fissa prima del confronto, cosi' il tempo
  // non dipende da quanto e' lungo l'input dell'attaccante.
  const pad = 256;
  const gb = Buffer.alloc(pad);
  const eb = Buffer.alloc(pad);
  g.copy(gb, 0, 0, Math.min(g.length, pad));
  e.copy(eb, 0, 0, Math.min(e.length, pad));
  return crypto.timingSafeEqual(gb, eb);
}

/** Token letto da header Authorization, cookie o query (serve per i download). */
export function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.query && req.query.token) return String(req.query.token);
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/(?:^|;\s*)od_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

// ---------------------------------------------------------------------------
// Freno ai tentativi violenti: il sito e' pubblico, quindi qualcuno potra'
// provare password a raffica. Blocchiamo l'IP dopo troppi errori.
// ---------------------------------------------------------------------------
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 1000 * 60 * 5;       // 5 minuti
const BLOCK_MS = 1000 * 60 * 15;        // 15 minuti di blocco
const attempts = new Map();

export function throttle(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);

  if (!entry || now > entry.reset) {
    return { blocked: false, remaining: MAX_ATTEMPTS - 1 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { blocked: true, retryInMs: entry.reset - now };
  }
  return { blocked: false, remaining: MAX_ATTEMPTS - entry.count };
}

export function registerFailure(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.reset) {
    attempts.set(ip, { count: 1, reset: now + WINDOW_MS });
  } else {
    entry.count += 1;
    // Chi supera il limite resta fuori piu' a lungo.
    if (entry.count >= MAX_ATTEMPTS) entry.reset = now + BLOCK_MS;
  }
  // Pulizia pigra per non crescere all'infinito.
  if (attempts.size > 5000) {
    for (const [key, value] of attempts) {
      if (now > value.reset) attempts.delete(key);
    }
  }
}

export function clearFailures(ip) {
  attempts.delete(ip);
}

export const OWNER_EMAIL = () => EMAIL;
export const OWNER_NAME = () => NAME;
