---
name: app-cloner
description: Clona un'app esistente analizzandone funzionalità, UI e architettura per ricrearne una versione simile da zero
---

# App Cloner Skill

Questa skill ti guida nella ricreazione di un'app esistente (da App Store, Play Store, web, ecc.) partendo da zero, mantenendo le funzionalità core ma con codice moderno e best practices.

## Come usarla

```bash
/skill app-cloner "nome-app" "url-o-riferimento" [tipo-app]
```

**Parametri:**
- `nome-app`: Nome dell'app da clonare (es. "Notion", "Todoist", "Instagram")
- `url-o-riferimento`: Link App Store, Play Store, sito web, screenshot, o descrizione dettagliata
- `tipo-app` (opzionale): `web` | `mobile` | `desktop` | `cli` | `api` (default: `web`)

## Workflow

### 1. Analisi dell'app originale
La skill raccoglie:
- **Funzionalità core** (CRUD, auth, real-time, pagamenti, ecc.)
- **User flows** principali (onboarding, task principali, settings)
- **UI/UX patterns** (navigation, layout, componenti ricorrenti)
- **Architettura tecnica** (se pubblico: stack, API, database)
- **Data model** (entità, relazioni, stati)

### 2. Piano di ricreazione
Genera un `SPEC.md` con:
- Stack tecnologico consigliato (moderno, maintenibile)
- Struttura progetto (monorepo, moduli, convenzioni)
- Database schema (Prisma/SQL/NoSQL)
- API contracts (REST/GraphQL/tRPC)
- Componenti UI riutilizzabili
- Stato management (locale, server, global)
- Testing strategy

### 3. Implementazione iterativa
Crea l'app in fasi:
1. **Foundation** - Setup, config, CI/CD, auth base
2. **Core Domain** - Models, services, business logic
3. **API Layer** - Endpoints, validation, error handling
4. **UI Shell** - Layout, routing, navigation, theme
5. **Feature Modules** - Una feature alla volta (vertical slices)
6. **Polish** - Accessibilità, performance, edge cases, tests

## Esempi d'uso

### Clonare un'app di note (tipo Notion)
```
/skill app-cloner "Notion" "https://notion.so" web
```

### Clonare un'app todo (tipo Todoist)
```
/skill app-cloner "Todoist" "https://todoist.com" mobile
```

### Clonare da screenshot/descrizione
```
/skill app-cloner "MyCustomApp" "Allegato: screenshot + descrizione funzionalità" web
```

## Output atteso

La skill produce:
```
progetto-clone/
├── SPEC.md              # Specifica completa
├── ARCHITECTURE.md      # Decisioni architetturali
├── TASKS.md             # Task breakdown ordinati
├── .claude/
│   └── context.md       # Contesto per sessioni future
├── apps/
│   ├── web/             # Frontend (React/Vue/Svelte + Vite)
│   ├── mobile/          # React Native / Expo (se mobile)
│   └── api/             # Backend (Node/Go/Python + framework)
├── packages/
│   ├── ui/              # Componenti condivisi
│   ├── config/          # Config condivise (ESLint, TS, Tailwind)
│   └── database/        # Prisma schema, migrations
└── docker-compose.yml   # Per dev locale
```

## Template per SPEC.md

```markdown
# Spec: [Nome App Clone]

## App Originale
- **Nome**: 
- **Riferimento**: 
- **Piattaforma target**: 

## Funzionalità Core (MVP)
1. [ ] Auth (email/password, OAuth, magic link)
2. [ ] [Feature 1]
3. [ ] [Feature 2]
...

## Data Model
```mermaid
erDiagram
  USER ||--o{ NOTE : creates
  NOTE ||--o{ TAG : has
```

## API Endpoints
| Metodo | Path | Descrizione |
|--------|------|-------------|
| POST | /api/auth/login | Login |
| GET | /api/notes | List notes |
...

## UI Components
- `Button`, `Input`, `Card`, `Modal`, `Dropdown`, `Toast`
- `NoteEditor`, `NoteList`, `TagPicker`, `SearchBar`

## Pages/Routes
- `/` → Dashboard
- `/notes/:id` → Editor
- `/settings` → Impostazioni
...

## Tech Stack
- **Frontend**: React 18 + TypeScript + Vite + Tailwind + TanStack Query
- **Backend**: Node.js + Fastify + tRPC + Prisma + PostgreSQL
- **Auth**: Better-Auth / NextAuth
- **Deploy**: Docker + Railway/Vercel/Fly.io
```

## Best Practices Applicate

- **Vertical slices**: Una feature completa (DB → API → UI) per volta
- **Type safety end-to-end**: tRPC o OpenAPI + generazione client
- **Component-first UI**: Storybook per componenti isolati
- **Database-first**: Prisma schema come source of truth
- **Tests**: Unit (Vitest), Integration (Playwright), Contract (Pact)
- **DX**: Hot reload, type-check on save, commit hooks

## Estensioni future

- `app-cloner:analyze` - Solo analisi, genera SPEC senza codice
- `app-cloner:migrate` - Migra codice legacy a stack moderno
- `app-cloner:diff` - Confronta due versioni di un'app

---

**Nota**: Per app complesse, la skill lavora in sessioni multiple. Usa `/skill app-cloner:continue` per riprendere.