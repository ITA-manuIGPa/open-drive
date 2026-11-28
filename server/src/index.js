import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const prisma = new PrismaClient();
const PORT = 3001;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Assicurati che la cartella uploads esista
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

async function getDemoUser() {
  let user = await prisma.user.findFirst({ where: { email: 'demo@opendrive.com' } });
  if (!user) {
    user = await prisma.user.create({
      data: { email: 'demo@opendrive.com', name: 'Demo User' }
    });
  }
  return user;
}

// 1. GET Files (supporta filtro cestino e parentId)
app.get('/api/files', async (req, res) => {
  try {
    const user = await getDemoUser();
    const { parentId, trash, shared } = req.query;

    let where = { userId: user.id };

    if (trash === 'true') {
      where.isDeleted = true;
    } else {
      where.isDeleted = false;
      if (shared === 'true') {
        where.isShared = true;
      } else {
        where.parentId = parentId ? parentId : null;
      }
    }

    const files = await prisma.file.findMany({
      where,
      orderBy: [{ isFolder: 'desc' }, { name: 'asc' }]
    });
    res.json(files);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// 2. POST Create Folder
app.post('/api/folders', async (req, res) => {
  try {
    const user = await getDemoUser();
    const { name, parentId } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const folder = await prisma.file.create({
      data: {
        name,
        isFolder: true,
        userId: user.id,
        parentId: parentId || null
      }
    });
    res.status(201).json(folder);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

// 3. POST Upload File
app.post('/api/files/upload', upload.single('file'), async (req, res) => {
  try {
    const user = await getDemoUser();
    const { parentId } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const fileRecord = await prisma.file.create({
      data: {
        name: req.file.originalname,
        isFolder: false,
        mimeType: req.file.mimetype,
        size: req.file.size,
        path: req.file.filename,
        userId: user.id,
        parentId: parentId || null
      }
    });
    res.status(201).json(fileRecord);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// 4. GET Download File / Preview URL
app.get('/api/files/:id/download', async (req, res) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file || file.isFolder) return res.status(404).json({ error: 'File not found' });
    const filePath = path.join(uploadDir, file.path);
    res.download(filePath, file.name);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// 5. PATCH Move to Trash / Restore
app.patch('/api/files/:id/trash', async (req, res) => {
  try {
    const { isDeleted } = req.body;
    const file = await prisma.file.update({
      where: { id: req.params.id },
      data: { isDeleted: isDeleted !== undefined ? isDeleted : true }
    });
    res.json(file);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to update trash status' });
  }
});

// 6. DELETE Permanent Delete
app.delete('/api/files/:id', async (req, res) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file) return res.status(404).json({ error: 'Not found' });

    if (!file.isFolder && file.path) {
      try { fs.unlinkSync(path.join(uploadDir, file.path)); } catch {}
    }

    await prisma.file.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to delete permanently' });
  }
});

// 7. GET Search
app.get('/api/files/search', async (req, res) => {
  try {
    const user = await getDemoUser();
    const { q } = req.query;
    if (!q) return res.json([]);
    const files = await prisma.file.findMany({
      where: {
        userId: user.id,
        isDeleted: false,
        name: { contains: q }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(files);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Search failed' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
});