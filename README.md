# SparePulse Nagpur

**Intelligent Machine Lifecycle & Local Spare-Part Procurement Platform.**

SparePulse connects stalled production lines across **Hingna MIDC, MIHAN, and Butibori MIDC** with verified local suppliers and repair hubs — combining QR machine passports, rule-based spare-part compatibility matching, smart inventory onboarding, and repair vs replacement cost analysis.

---

## Key Features

1. **Mock Authentication & Role-Based Access (`/login`)**
   - Persistent mock sessions (survive refreshes) protecting `/engineer/*` and `/vendor/*` routes.
   - Engineers cannot access vendor routes and vice versa; no unrestricted portal switching when signed in.
   - Centralized in `frontend/lib/auth.ts` so it can be swapped with Supabase Auth later.
   - *Note: Mock authentication is for demonstration only, not production security.*

2. **Machine Registry & QR Digital Passports (`/engineer/machines`, `/engineer/scan`)**
   - Register machines, manage dynamic technical configurations, installed components, maintenance histories, and documents.
   - Generate and download unique machine QR codes (`qrcode`) encoding only the machine URL.
   - Scan QR codes via camera (`html5-qrcode`), QR image upload, or manual Machine ID entry.

3. **Intelligent Spare-Part Compatibility Engine (`/engineer/search`)**
   - Deterministic rule-based matching across manufacturers with category-specific rules, weights, and tolerances.
   - Clearly separates **Exact Matches**, **Compatible Alternatives**, **Unverified** (missing critical specs), and **Disqualified** (critical mismatch) parts.
   - Side-by-side part comparison and mandatory engineer verification checkbox before requesting alternatives.

4. **Repair vs Replacement Engine (`/engineer/repairs`)**
   - Compares replacement cost + procurement downtime vs repair cost range + turnaround downtime using your hourly production loss input.
   - Transparently displays assumptions, distinguishes estimates from confirmed quotes, and never recommends unsafe/infeasible repairs.

5. **Smart Inventory Onboarding (`/vendor/import`)**
   - Real **Excel (`.xlsx`)** and **CSV** parsing using **SheetJS (`xlsx`)**, with downloadable `.xlsx` / `.csv` templates.
   - Editable preview table highlighting missing fields, invalid values, and potential duplicates.
   - **PDF & image** uploads use a clearly labelled **mock extraction adapter** (never silently fabricates missing specs).

6. **Emergency SOS & Unified Data Layer**
   - Broadcast critical line-down SOS alerts and issue verified `SP-XXXX` pickup passes.
   - Centralized `localStorage` repository (`frontend/lib/repository.ts`) shared across both portals, ready for PostgreSQL/Supabase migration.

---

## Demo Credentials

All demo accounts use password: **`demo123`**

| Role | Email | Organization |
| --- | --- | --- |
| **Engineer** | `engineer@sparepulse.demo` | Shree Ganesh Auto Works (Hingna MIDC) |
| **Engineer** | `priya.eng@sparepulse.demo` | Orange City Precision Pvt Ltd (MIHAN) |
| **Vendor** | `vendor@sparepulse.demo` | Nagpur Bearing & Belt House (Hingna MIDC) |
| **Vendor** | `repair.vendor@sparepulse.demo` | Shree Sai Motor Rewinding & Spares (Hingna MIDC) |

---

## End-to-End Demo Workflow

1. Sign in as **Engineer** (`engineer@sparepulse.demo` / `demo123`).
2. Go to **Scan Machine** and enter `MCH-HNG-001` (or scan its QR code from the passport page).
3. Open **Components** → click **Find compatible spares** on *Main Spindle Front Support Bearing*.
4. Compare SKF exact match, NBC/FAG compatible alternatives, NSK unverified entry, and disqualified 6206 bearing.
5. Open **Repair options** to compare replacement vs repair including hourly downtime loss.
6. Verify and submit a procurement or repair request, then log completed work to the machine's **Maintenance History**.
7. Sign out and sign in as **Vendor** (`vendor@sparepulse.demo` / `demo123`) to manage inventory, test **Smart Import** with the downloadable template, and accept/dispatch requests.

---

## Setup & Commands

```powershell
cd frontend
npm install
npm run dev
```

Run unit tests (compatibility rules, RBAC, validation, repair calculations):

```powershell
cd frontend
npx tsx --test tests/engines.test.ts
```

Production build:

```powershell
cd frontend
npm run build
```

---

## Mock Limitations (Transparent)
- Authentication uses client-side mock credentials and `localStorage` sessions.
- PDF and image inventory extraction uses a clearly labelled mock adapter rather than a live OCR/LLM service.
- Machine document attachments are metadata references rather than hosted binary files.
- Persistence uses browser `localStorage` behind `frontend/lib/repository.ts`.
