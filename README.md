# SparePulse Nagpur

**Zero Downtime. Instant Local Spare Parts.**

A hyperlocal industrial emergency dispatch grid connecting stalled production lines across **Hingna MIDC, MIHAN, and Butibori MIDC** with nearby factory storerooms, local dealers, and verified repair hubs — cutting machine downtime from **hours to under 25 minutes**.

---

## Why It Wins

Every minute a production line sits idle costs factories lakhs. SparePulse replaces frantic phone trees and WhatsApp forwards with one unified dispatch layer:

- **Dedicated Role Portals** — Clean, separate Next.js routes for **Factory Engineers** (`/engineer`) and **Vendors / Suppliers** (`/vendor`), launched from a focused role selector (`/`).
- **Fuzzy Store-Register Search** — Finds parts even through messy shorthand (`6205 brg`, `prox sensor`, `v belt b52`) and ranks them by match quality + real pickup ETA on a live **Leaflet** map.
- **Full Vendor Inventory CRUD** — Add, edit, and delete live spare-part listings with instant sync to Engineer search and `localStorage` persistence.
- **Emergency Borrow & Pickup Passes** — Broadcast critical line-down **SOS alerts** and issue verified **`SP-XXXX` gate authorization passes** with one-click Google Maps directions and WhatsApp dispatch summaries.
- **Zero-Cost Vercel Ready** — Ships with all **15 Nagpur MIDC nodes** and **49 industrial spares** built right into the Next.js frontend.

---

## Project Structure

```text
sparepulse/
├── frontend/          # Next.js (App Router) + TypeScript + Tailwind + Leaflet
│   ├── app/
│   │   ├── page.tsx            # Role selection landing (/)
│   │   ├── engineer/page.tsx   # Engineer search, map & SOS (/engineer)
│   │   └── vendor/page.tsx     # Vendor CRUD & live SOS queue (/vendor)
│   ├── components/    # Bento UI, Leaflet map, CRUD manager & modals
│   └── lib/           # Seeded Nagpur MIDC dataset + localStorage CRUD store
├── vercel.json        # Single-service Next.js Vercel config
└── README.md
```

---

## Quick Start

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`:
- **`/`** — Choose your workspace (Engineer or Vendor)
- **`/engineer`** — Search spares, explore the live Nagpur MIDC map, or broadcast an SOS
- **`/vendor`** — Select your unit once, manage inventory with full Add / Edit / Delete CRUD, and claim SOS alerts

---

## Deploy on Vercel

1. Push the repository to GitHub.
2. Import the repo in Vercel — [vercel.json](file:///d:/hackathon/sparepulse/vercel.json) automatically builds `frontend/` as a single static Next.js app on the free tier.

---

## Built For

**Nagpur MIDC Industrial Cluster** — Hingna MIDC &bull; MIHAN &bull; Butibori MIDC
