# Coding Standards

## General
- Keep changes minimal, readable, and modular; avoid dead code and unused imports.
- Prefer mature, well-supported libraries over custom implementations (e.g., tables, charts, drag-and-drop).
- Never commit secrets or credentials; use environment variables or config files.
- Use consistent error handling; fail fast with clear, actionable messages.
- Keep comments brief and focused on *why*, not *what*.

## Python Backend (`backend/`)
- Target Python 3.12 and manage dependencies with `uv` (`pyproject.toml` / `uv.lock`).
- Add type hints to all function signatures and public interfaces.
- Validate API inputs and outputs with Pydantic models; keep FastAPI route handlers thin.
- Use SQLAlchemy Core for database access; **no raw SQL**, except to turn on row level security in a migration.
- Follow PEP 8 naming (`snake_case` functions/vars, `PascalCase` classes, `UPPER_SNAKE_CASE` constants).
- Write unit and API tests with `pytest` in `backend/tests/`.

## Node.js / TypeScript Frontend (`frontend/`)
- Target Node.js 24+ (LTS) with React, Vite, and npm workspaces.
- Keep TypeScript `strict` enabled with `noUnusedLocals` and `noUnusedParameters`; avoid `any`.
- Use functional React components and hooks; keep components small and focused.
- Use Zod + React Hook Form for form validation and TanStack Query for server state.
- Follow standard naming (`camelCase` vars/functions, `PascalCase` components/types, `UPPER_SNAKE_CASE` constants).
- Write unit/component tests with Vitest and React Testing Library.

## Testing & Quality
- **Minimum code coverage: 80%** for both backend and frontend code.
- Tests must use an isolated test database—never mutate local user data.
- Cover happy paths, edge cases, and error paths for new or changed behavior.
- End-to-end and volume tests live in `e2e/` using Playwright Test.
- `npm test` (frontend, backend, e2e, and volume suites) must pass before completing any work.
