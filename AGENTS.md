# AGENTS.md — SparePulse Platform Architecture & Conventions

## Overview
SparePulse is a Next.js App Router (TypeScript + Tailwind CSS v4) industrial machine lifecycle and spare-part procurement platform designed for Nagpur MIDC (Hingna MIDC, MIHAN, Butibori MIDC).

## Architecture
- `frontend/app/` — App Router pages:
  - `/` — Public landing page with role-specific sign-in CTAs
  - `/login` — Mock authentication page with demo credentials
  - `/engineer/*` — Role-protected Engineer Portal (`overview`, `machines`, `machines/[id]`, `scan`, `search`, `repairs`, `sos`, `requests`, `settings`)
  - `/vendor/*` — Role-protected Vendor Portal (`overview`, `inventory`, `import`, `repairs`, `requests`, `orders`, `analytics`, `settings`)
- `frontend/components/` — Reusable UI shell (`PortalShell.tsx`), `AuthContext.tsx`, `SpareMap.tsx`, `VendorInventoryCrud.tsx`, and modals (`ContactModal`, `SosModal`, `PassModal`).
- `frontend/lib/` — Business logic & data layer (strictly separated from UI):
  - `types.ts` — Domain models for users, nodes, inventory, compatibility, machines, maintenance, repairs, procurement, imports, and SOS.
  - `seedData.ts` — Interconnected seed data (demo users, 15 MIDC nodes, 28 enriched inventory items, 4 machines, 5 repair services, sample requests).
  - `repository.ts` — Centralized persistence layer over `localStorage` with in-memory SSR fallback. UI components must never read/write `localStorage` directly (except theme preference).
  - `auth.ts` — Centralized mock authentication & RBAC helpers (`canAccessRoute`, `authenticateUser`). Ready to swap with Supabase Auth.
  - `compatibilityEngine.ts` — Deterministic rule-based spare-part compatibility engine with critical spec constraints, tolerances, and `unverified` handling for missing specs.
  - `repairEngine.ts` — Transparent rule-based Repair vs Replacement total operational cost engine with safety feasibility gating.
  - `inventoryImport.ts` — Provider-independent import layer: real SheetJS parsing for `.xlsx`/`.csv`, clearly labelled mock extraction adapter for PDF/images (never fabricates missing specs).
  - `inventoryValidation.ts` — Pure validation, duplicate detection, and low-stock helpers.

## Core End-to-End Workflow
**Scan Machine (`/engineer/scan`) → Identify Component (`/engineer/machines/[id]`) → Find Compatible Spare Parts (`/engineer/search`) → Compare Repair vs Replacement (`/engineer/repairs`) → Initiate Request → Log to Machine History (`/engineer/requests`)**

## Important Constraints
- Preserve SparePulse palette: `#F4F6F9` canvas, `#FFFFFF` rounded cards, `#12161F` charcoal ink/pills, `#D9232D` signal red accent, emerald verified status.
- Mock authentication is strictly for demonstration — not production security.
- Never silently generate missing technical specifications during import or compatibility evaluation.
- Never recommend repairs flagged `technically_feasible === false`.
- Keep changes minimal, typed, modular, and free of unused dependencies.

## Verification Commands
```powershell
cd frontend
node --test tests/engines.test.ts # or: npx tsx --test tests/engines.test.ts
npm run build
```
