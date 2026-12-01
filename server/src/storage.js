import 'dotenv/config';

/**
 * Storage abstraction per OpenDrive.
 * I binari dei file vivono su Supabase Storage (accessibile via HTTPS/IPv4),
 * non su disco locale: cosi' PC, telefono e tablet vedono gli STESSI file.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || 'opendrive';

export const storageEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

function headers(extra = {}) {
  return {
    Authorization: `Bearer ${SUPABASE_KEY}`,
    ...extra,
  };
}

// Codiamo ogni segmento separatamente: il separatore '/' deve restare tale,
// altrimenti Supabase non trova l'oggetto.
function encodeKey(key) {
  return String(key).split('/').map(encodeURIComponent).join('/');
}

/** Crea il bucket se non esiste (idempotente). */
export async function ensureBucket() {
  if (!storageEnabled) return;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name: BUCKET, public: false, file_size_limit: 1073741824 }),
  });
  if (!res.ok) {
    const body = await res.text();
    // "already exists" / 409 va bene: il bucket e' gia' pronto
    if (res.status !== 409 && !body.includes('already exists')) {
      throw new Error(`Supabase Storage: impossibile creare il bucket (${res.status}): ${body}`);
    }
  }
}

/** Carica un binario. Restituisce la "path" dell'oggetto da salvare nel DB. */
export async function putObject(key, buffer, mimeType) {
  const res = await fetch(
    `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodeKey(key)}`,
    {
      method: 'PUT',
      headers: headers({
        'Content-Type': mimeType || 'application/octet-stream',
        'x-upsert': 'true',
      }),
      body: buffer,
    }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Upload su Supabase Storage fallito (${res.status}): ${body}`);
  }
  return key;
}

/** Scarica un binario come Buffer. */
export async function getObject(key) {
  const res = await fetch(
    `${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${encodeKey(key)}`,
    { headers: headers() }
  );
  if (!res.ok) {
    throw new Error(`Download da Supabase Storage fallito (${res.status})`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/** URL temporaneo e firmato per far scaricare il file direttamente dal browser. */
export async function createSignedUrl(key, expiresIn = 60) {
  const res = await fetch(
    `${SUPABASE_URL}/storage/v1/object/sign/${BUCKET}/${encodeKey(key)}`,
    {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn }),
    }
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Impossibile firmare l'URL (${res.status}): ${body}`);
  }
  const data = await res.json();
  const path = data.signedURL ?? data.url ?? '';
  return path.startsWith('http') ? path : `${SUPABASE_URL}${path}`;
}

export async function removeObject(key) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}`, {
    method: 'DELETE',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ prefixes: [key] }),
  });
  return res.ok;
}

export { BUCKET, SUPABASE_URL };
