# Walkstart

Walkstart is a community-powered hidden-place discovery MVP. It includes a React frontend and an Express + Prisma REST API.

## Demo accounts

- `maya@walkstart.demo` / `walkstart123`
- `arjun@walkstart.demo` / `walkstart123`
- `zoe@walkstart.demo` / `walkstart123`

## Run locally

```powershell
npm install
npm install --prefix apps/web
npm install --prefix apps/api
npm run db:setup
npm run dev
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`
- API health: `http://localhost:4000/api/health`

The local database uses SQLite through Prisma for a zero-configuration demo. The schema is normalized and can be adapted to PostgreSQL by changing the Prisma datasource provider and `DATABASE_URL`.

## Commands

- `npm run dev` — start web and API
- `npm run build` — build frontend and backend
- `npm run db:setup` — migrate and seed the database
- `npm run db:migrate --prefix apps/api`
- `npm run db:seed --prefix apps/api`

## Environment

Copy `apps/api/.env` if you need to change local values. Production deployments should set `DATABASE_URL`, `JWT_SECRET`, `PORT`, and `WEB_ORIGIN`.

The payment flow is explicitly simulated and does not process real transactions or use a payment provider.
