# Walkstart

Walkstart is a community-powered hidden-place discovery MVP. It includes a React frontend and an Express + Prisma REST API.

## Demo accounts

- `maya@walkstart.demo` / `walkstart123`
- `arjun@walkstart.demo` / `walkstart123`
- `zoe@walkstart.demo` / `walkstart123`

## Run locally

```powershell
npm install
npm run dev
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`
- API health: `http://localhost:4000/api/health`

The API development command applies pending Prisma migrations before starting. The repository uses npm workspaces. Copy `apps/api/.env.example` to `apps/api/.env` and configure the database, signing secret, and optional Google Maps key. Copy `apps/web/.env.example` to `apps/web/.env` when you need to set a non-default API base URL. The local database uses SQLite through Prisma.

## Commands

- `npm run dev` — start web and API together
- `npm run dev:web` / `npm run dev:api` — start either app
- `npm run build` — build the frontend
- `npm run build:api` — build the backend
- `npm run build:all` — build both applications
- `npm run db:migrate --prefix apps/api`
- `npm run db:seed --prefix apps/api`

`npm run db:setup` seeds demo data; seeding clears existing application records, so use it only with a fresh or disposable database.

The backend is organized by routes, controllers, services, validators, middleware, configuration, and database access under `apps/api/src`. The frontend keeps screens in `apps/web/src/pages`, shared UI in `components`, and application concerns in `hooks`, `context`, `services`, `routes`, `types`, and `styles`.

The payment flow is explicitly simulated and does not process real transactions or use a payment provider.
