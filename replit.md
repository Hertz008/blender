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

- **DepthForge** (`artifacts/depthforge`, react-vite, served at `/`) — Browser-based platform that converts photos into interactive textured 3D models. NO backend AI calls — frontend-only static app. Two modes:
  - **Modo Rápido (offline, default)**: Local depth-relief pipeline. Background removal (@imgly/background-removal) → Depth-Anything-v2-small via Transformers.js WASM Web Worker → custom mesh builder produces a textured PlaneGeometry with alphaTest cutout and per-vertex Z displacement. Adjustable depth intensity slider (0-3x).
  - **Modo IA Real (online)**: Calls Tencent's Hunyuan3D-2 Hugging Face Space via `@gradio/client` (`/generation_all` endpoint) → returns a textured `.glb` mesh loaded with `GLTFLoader`. Free, no API key, but depends on HF Space availability (may queue or 503 under load — falls back to local mode automatically).

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
