RBAC/ABAC/ReBAC Simulator (Next.js + shadcn/ui)

Tech choices
- Next.js 14 App Router, TypeScript
- Tailwind CSS with shadcn-style UI primitives (local components)
- HTTP integration with Cerbos (/api/check/resources and /api/plan/resources)

Quick start
1) cd simulator-ui
2) Copy .env.example to .env.local and adjust CERBOS_HTTP_URL if needed (default http://localhost:3592)
3) Install deps and run dev server:
   npm install
   npm run dev
   # or: pnpm i && pnpm dev | yarn && yarn dev
4) Open http://localhost:3000

Cerbos connection
- By default this UI calls the Cerbos HTTP API at http://localhost:3592
- Set CERBOS_HTTP_URL in .env.local to point elsewhere

Notes
- includeMeta=true is sent so the UI can display matchedPolicy and derived roles
- The Plan Resources API is also called to surface a human-readable condition (filterDebug)
- Scenarios are saved to browser localStorage

