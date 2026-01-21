# Repository Guidelines

## Project Structure & Module Organization
- Next.js App Router in `src/app` (UI, routes).
- Shared server/util code in `lib/` (import with `@/...`).
- Background jobs in `workers/` (TypeScript) → compiled to `dist/workers/`.
- Database schema/migrations in `prisma/schema.prisma` and `prisma/migrations/`.
- Tests in `test/*.test.ts` (Vitest). Static assets in `public/`.

## Build, Test, and Development Commands
- `npm run dev` — Run the Next.js app locally (Turbopack).
- `npm run build` / `npm start` — Build and serve production app.
- `npm run worker:dev` — Watch/execute `workers/video-generation-worker.ts`.
- `npm run worker:build` / `npm run worker:start` — Compile and run workers from `dist/`.
- `npm run dev:all` — Run app and worker together.
- `npm test` / `npm run test:ui` — Run Vitest (CLI / browser UI).
- `npm run lint` — ESLint with Next + TS config.

## Coding Style & Naming Conventions
- Language: TypeScript (strict). Indentation: 2 spaces.
- React components: PascalCase files (e.g., `StoryboardEditor.tsx`).
- Utilities in `lib/`: lowerCamelCase (e.g., `authHelpers.ts`).
- Prefer named exports in utilities; default exports acceptable for pages/components.
- Use `@/...` imports; avoid deep relative paths. Run `npm run lint` before pushing.

## Testing Guidelines
- Framework: Vitest (`vitest.config.ts`, `environment: 'node'`).
- Location/name: `test/*.test.ts`.
- Mocks: toggle with `SORA_MOCK_MODE=true` and/or `VEO_MOCK_MODE=true`.
- Run: `npm test` (add `--ui` for browser runner). Coverage not enforced.

## Commit & Pull Request Guidelines
- Conventional Commits: `feat: …`, `fix: …`, `chore: …`.
- PRs include: clear summary, linked issues, test steps, and UI screenshots when relevant.
- Ensure CI green: lint, tests, and no type errors.

## Security & Configuration
- Copy `.env.example` to `.env`, then run `node scripts/generate-encryption-key.js`.
- Store credentials via env vars; never commit secrets.
- For DB changes, create Prisma migrations: `npx prisma migrate dev`.

