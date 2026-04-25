# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## User Preferences

- **Communication language**: Brazilian Portuguese (PT-BR). Always reply to the user in PT-BR.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

- **DepthForge** (`artifacts/depthforge`, react-vite, served at `/`) — Browser-based platform that converts photos into interactive textured 3D models. All AI runs locally in the browser via WebAssembly + ONNX (Transformers.js + @imgly/background-removal). Uses Three.js + React Three Fiber for the 3D viewer. NO backend AI calls — frontend-only static app.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
