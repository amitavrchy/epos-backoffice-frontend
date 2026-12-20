# epos-backoffice-frontend

Back office (admin) web application for products, inventory, staff, reports, devices and settings. React + TypeScript + Vite.

Sign in with a Back Office account (or register a new business). Hash-routed sections (`#/products`, `#/reports` …):

- **Dashboard**: today vs yesterday, sales by hour, top products, tenders.
- **Products**: products (quick/advanced add, inline editing, column chooser, CSV export, modifier groups), categories, modifiers (multiple choice groups), suppliers, brands.
- **Stock**: stock levels per location with low/negative flags and Adjust Stock (add or set, reason, cost, min/max, alerts); stock takes (filtered lists, Set / Add To counting, quick scan, complete/cancel).
- **Reports**: sales by product/category/staff/device/location/supplier/brand/customer type/dining option/eat in-out/wet-dry/modifiers/hour/day, sales summary, time comparison, covers, ordered products; banking (tenders, end of day, float adjustments, petty cash, no sales); refunds, voids, discounts. Every report exports CSV via the API. Transactions list (completed / open-held-ordered / cancelled) with a detail drawer.
- **Customers**, **Staff** (with roles & permission editor), **Hospitality** (drag-and-drop table plan editor, order channels, courses).
- **Setup**: company details & receipt customisation (logo, header/footer, options), locations, devices (licence unassign), order printers (channel routing per till), hardware status from the local device bridge, tax rates/groups, tender types, refund/discount/cash reasons.

Money is held as integer minor units by the API and displayed in the business currency. The Hardware page talks to the local device bridge (epos-device-integration); only the bridge simulators have been exercised, not real devices.

Demo data: run `npm run seed` in epos-backend, then sign in as `demo@example.com` / `demo1234`.

## Epos repositories

This project is split into separate repositories (no monorepo). They talk to each other over HTTP/WebSocket APIs only.

| Repository | Purpose | Default port |
| --- | --- | --- |
| epos-pos-frontend | Cashier till app for touch terminals, plus customer-facing screen at /customer-display | 5173 |
| epos-backoffice-frontend | Back office web app: products, inventory, staff, reports, devices, settings | 5174 |
| epos-backend | Main API (NestJS + PostgreSQL) | 4000 |
| epos-kitchen-display | Kitchen display screen for hospitality orders | 5175 |
| epos-online-ordering | Customer-facing online ordering for collection and delivery (Next.js) | 3000 |
| epos-device-integration | Local device bridge on the till machine: scanners, printers, cash drawer, scales, displays, kitchen routing, payment terminals | 4100 |

## Run

```bash
npm install
cp .env.example .env
npm run dev            # http://localhost:5174
npm run build
npm run lint
```

## Environment

| Variable | Default | Description |
| --- | --- | --- |
| VITE_API_URL | http://localhost:4000/api | epos-backend base URL |
| VITE_DEVICE_SERVICE_URL | http://localhost:4100 | device bridge HTTP URL |
