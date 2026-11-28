# Spec: Google Drive Clone ("OpenDrive")

## 1. Panoramica
Un clone di Google Drive focalizzato sulle funzionalità core: gestione gerarchica di file e cartelle, upload/download di file, visualizzazione a griglia/lista e ricerca.

## 2. Tech Stack
- **Frontend**: React (Vite) + Tailwind CSS + Lucide Icons + TanStack Query
- **Backend**: Node.js + Express + Prisma ORM
- **Database**: SQLite (per sviluppo locale facile) o PostgreSQL
- **Storage**: File system locale (`/uploads`) per i binari dei file

---

## 3. Database Schema (Prisma)

```prisma
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id        String   @id @default(uuid())
  email     String   @unique
  name      String
  files     File[]
  createdAt DateTime @default(now())
}

model File {
  id           String    @id @default(uuid())
  name         String
  isFolder     Boolean   @default(false)
  mimeType     String?   // es. 'image/png', 'application/pdf', null se cartella
  size         Int?      // in bytes, null se cartella
  path         String?   // percorso fisico del file salvato su disco
  parentId     String?   // ID della cartella genitore (null = root / "Il mio Drive")
  parent       File?     @relation("FolderContents", fields: [parentId], references: [id], onDelete: Cascade)
  children     File[]    @relation("FolderContents")
  userId       String
  user         User      @relation(fields: [userId], references: [id])
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}
```

---

## 4. API Endpoints

| Metodo | Path | Descrizione |
|--------|------|-------------|
| GET | `/api/files?parentId=xxx` | Lista file/cartelle di una cartella (o root se vuoto) |
| POST | `/api/folders` | Crea una nuova cartella |
| POST | `/api/files/upload` | Carica un file (Multipart/form-data) |
| GET | `/api/files/:id/download` | Scarica il file binario |
| DELETE | `/api/files/:id` | Elimina file o cartella (con cascade) |
| GET | `/api/files/search?q=query` | Cerca file per nome |

---

## 5. UI Layout & Componenti

- **Sidebar**: Il mio Drive, Condivisi, Recenti, Cestino, Barra di storage usato.
- **Header**: Barra di ricerca globale, pulsante profilo.
- **Action Bar**: Pulsante "+ Nuovo" (Crea cartella / Carica file), breadcrumbs di navigazione (`Mio Drive > Cartella > Sottocartella`), switch Vista Griglia / Vista Lista.
- **Griglia/Tabella**: Icona distintiva per tipo (📁, 📄, 🖼️, 📊), Nome, Ultima modifica, Dimensione.
- **Menu Contestuale**: Rinomina, Elimina, Scarica.
