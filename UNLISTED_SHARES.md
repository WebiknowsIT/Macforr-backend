# Unlisted Shares — Complete Flow Guide

This document describes the **end-to-end Unlisted Shares feature**: database schema, Mac4Admin (frontend + BFF), Mac4Backend APIs, investor/mobile APIs, and the buy transaction flow.

**Projects**

| Project | Role |
|---------|------|
| `macforr-backend` | REST API, PostgreSQL, migrations, seeders |
| `macforr-admin` | Admin panel (Next.js BFF → backend) |
| Investor app (mobile/web) | Consumes `/api/investor/*` directly |

**Base URL (local):** `http://localhost:5000`  
**Admin panel (local):** `http://localhost:3000`

---

## 1. Feature overview

Unlisted shares are pre-IPO / private company equity offerings. Each listing is tied to a **company** master record and supports:

- Current price and available quantity
- Minimum purchase quantity and settlement date
- **Tiered pricing** (volume discounts)
- **Company profile** on detail (fundamentals, board, documents)
- **Price history chart** (1M, 3M, 6M, 1Y, 3Y, 5Y)
- **Latest insight** (news/article) on asset detail
- **Buy flow** via transactions (initiate → signature → payment — Digio/payment pending)

Only `type = unlisted_share` is supported. Gold, silver, and FD are out of scope for this module.

---

## 2. Architecture

```mermaid
flowchart TB
  subgraph Admin["Mac4Admin"]
    UI["/masters/unlisted-shares"]
    BFF["/api/admin/unlisted-shares"]
  end

  subgraph Backend["Mac4Backend"]
    API["/api/admin/unlisted-shares"]
    InvAPI["/api/investor/unlisted-shares"]
    DB[(PostgreSQL)]
  end

  subgraph Mobile["Investor App"]
    App["Browse / Detail / Buy"]
  end

  UI --> BFF
  BFF --> API
  App --> InvAPI
  API --> DB
  InvAPI --> DB
```

**Request path (admin)**

```
Browser → Next.js page → services/admin-api/unlisted-shares.ts
       → /api/admin/unlisted-shares (BFF route)
       → macforr-backend /api/admin/unlisted-shares
       → unlistedSharesService (unlisted_shares table)
```

**Legacy redirects**

| Old path | Redirects to |
|----------|----------------|
| Legacy `/masters/assets` | Removed — use `/masters/unlisted-shares` only |

---

## 3. Database schema

### Core tables

| Table | Purpose |
|-------|---------|
| `sectors` | Industry classification |
| `unlisted_companies` | Company master (about, strengths, weaknesses, logo) |
| `unlisted_company_fundamentals` | Market cap, P/E, exchange, etc. |
| `unlisted_company_board_members` | Board list |
| `unlisted_company_documents` | Annual reports, DRHP, etc. |
| `unlisted_shares` | Listings (was `assets`) |
| `unlisted_share_pricing_tiers` | Volume-based rates (was `asset_pricing_tiers`) |
| `unlisted_company_price_history` | Chart points per company/share |
| `insights` | News linked to company or share |
| `transactions` | Buy orders (`unlisted_share_id`) |

### `unlisted_shares` (key columns)

| Column | Type | Notes |
|--------|------|-------|
| `id` | bigint | PK |
| `unlisted_company_id` | bigint | FK → `unlisted_companies`, required for unlisted_share |
| `type` | enum | Always `unlisted_share` |
| `source` | enum | `system`, `external`, `corporate` |
| `name` | string | Display name |
| `price` | decimal | Current price per share |
| `available_qty` | decimal | Stock available |
| `min_purchase_qty` | decimal | Minimum order size |
| `settlement_date` | date | Expected settlement |
| `display_order` | int | Sort on listing |
| `status` | enum | `active`, `inactive`, `blocked` |
| `deleted_at` | timestamp | Soft delete |

### `unlisted_share_pricing_tiers`

| Column | Notes |
|--------|-------|
| `unlisted_share_id` | FK → `unlisted_shares.id` |
| `min_qty`, `max_qty` | Tier range (`max_qty` null = open-ended) |
| `rate_per_share` | Price in this tier |
| `sort_order` | Display order |

### Migrations (order)

1. `20260401102159_create_assets_table.js` — creates `assets` (later renamed)
2. `20260526140500_alter_assets_add_company_fields.js` — `unlisted_company_id`, min qty, settlement
3. `20260526150000_create_asset_pricing_tiers_table.js`
4. `20260526170000_create_company_price_history_table.js`
5. `20260527120000_rename_assets_to_unlisted_shares.js` — renames tables

### Seeders

```bash
cd macforr-backend
npm run migrate
npx knex seed:run --specific=02_sectors_and_companies_seeder.js
npx knex seed:run --specific=03_unlisted_shares_seeder.js
npx knex seed:run --specific=04_insights_seeder.js
npx knex seed:run --specific=05_company_price_history_seeder.js
```

Or run all: `npm run seed`

---

## 4. Mac4Admin — Frontend & BFF

### UI routes

| Route | Page | Action |
|-------|------|--------|
| `/masters/unlisted-shares` | List | Search, paginate, edit, delete |
| `/masters/unlisted-shares/add` | Create | Form with tiers |
| `/masters/unlisted-shares/[id]/edit` | Edit | Update share + tiers |

**Sidebar:** Masters → **Unlisted Shares**

### Key files

| File | Purpose |
|------|---------|
| `app/(admin)/masters/unlisted-shares/page.tsx` | List page |
| `app/(admin)/masters/unlisted-shares/add/page.tsx` | Create page |
| `app/(admin)/masters/unlisted-shares/[id]/edit/page.tsx` | Edit page |
| `components/UnlistedShareForm.tsx` | Create/edit form + tiered pricing |
| `types/unlisted-shares.ts` | TypeScript types |
| `services/admin-api/unlisted-shares.ts` | API client |
| `app/api/admin/unlisted-shares/route.ts` | BFF: list, create |
| `app/api/admin/unlisted-shares/[id]/route.ts` | BFF: get, update, delete |

### Admin API client functions

```typescript
listUnlistedShares({ search?, page?, type?, status?, companyId? })
getUnlistedShare(id)
createUnlistedShare(payload)
updateUnlistedShare(id, payload)
deleteUnlistedShare(id)  // soft delete
```

### Create / update payload (admin)

```json
{
  "companyId": 1,
  "type": "unlisted_share",
  "source": "system",
  "name": "National Stock Exchange Ltd",
  "price": 1935.01,
  "availableQty": 5000,
  "minPurchaseQty": 2,
  "settlementDate": "2024-04-17",
  "displayOrder": 1,
  "status": "active",
  "pricingTiers": [
    { "minQty": 2, "maxQty": 25, "ratePerShare": 1935.01, "sortOrder": 0 },
    { "minQty": 26, "maxQty": 49, "ratePerShare": 1915.01, "sortOrder": 1 },
    { "minQty": 50, "maxQty": null, "ratePerShare": 1905.01, "sortOrder": 2 }
  ]
}
```

**Prerequisites before creating a share:** at least one **Sector** and **Company** must exist under Masters.

---

## 5. Mac4Backend — Admin APIs

**Auth:** `Authorization: Bearer <accessToken>`  
**Roles:** `superadmin`, `admin`, `support_manager`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/unlisted-shares` | List (query: `page`, `limit`, `search`, `status`, `type`, `companyId`) |
| GET | `/api/admin/unlisted-shares/:id` | Detail + pricing tiers |
| POST | `/api/admin/unlisted-shares` | Create |
| PUT | `/api/admin/unlisted-shares/:id` | Update (replaces pricing tiers if sent) |
| DELETE | `/api/admin/unlisted-shares/:id` | Soft delete |

### Company price history (chart data for admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/companies/:id/price-history` | List points (`from`, `to`, `unlistedShareId`, `limit`) |
| PUT | `/api/admin/companies/:id/price-history` | Bulk upsert `points[]` |

**Upsert body example:**

```json
{
  "points": [
    {
      "recordedOn": "2026-01-15",
      "unlistedShareId": 1,
      "price": 1920.5,
      "changeAmount": 12.5,
      "changePercent": 0.65
    }
  ]
}
```

### Related admin APIs

| Resource | Endpoint |
|----------|----------|
| Sectors | `/api/admin/sectors` |
| Companies | `/api/admin/companies` |
| Insights | `/api/admin/insights` |
| Transactions (monitor) | `/api/admin/transactions` |

---

## 6. Investor / mobile APIs

**Auth:** `Authorization: Bearer <accessToken>` (after signup/login)

### Unlisted shares

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/investor/unlisted-shares` | Active listings (`?type=unlisted_share&page=1&limit=20`) |
| GET | `/api/investor/unlisted-shares/:id` | Detail: `unlistedShare` + `company` + `latestInsight` |
| GET | `/api/investor/unlisted-shares/:id/pricing` | Tier table for discount modal |
| GET | `/api/investor/unlisted-shares/:id/price-history?range=1M` | Chart data (`1M`, `3M`, `6M`, `1Y`, `3Y`, `5Y`) |
| POST | `/api/investor/unlisted-shares/:id/quote` | Price quote for quantity |

### Quote request / response

**Request:**

```json
{ "quantity": 10 }
```

**Response (`data`):**

```json
{
  "unlistedShareId": 1,
  "quantity": 10,
  "ratePerShare": 1935.01,
  "totalAmount": 19350.1,
  "settlementDate": "2024-04-17",
  "appliedTier": { "id": 1, "minQty": 2, "maxQty": 25, "ratePerShare": 1935.01 }
}
```

### Detail response shape

```json
{
  "success": true,
  "data": {
    "unlistedShare": { "id": 1, "name": "...", "price": 1935.01, "pricingTiers": [...] },
    "company": { "id": 1, "name": "...", "fundamentals": {}, "boardMembers": [], "documents": [] },
    "latestInsight": { "id": 1, "title": "...", "summary": "...", "articleUrl": "..." }
  }
}
```

### Insights (related)

| Method | Endpoint |
|--------|----------|
| GET | `/api/investor/insights` |
| GET | `/api/investor/insights/:id` |

---

## 7. Buy flow (transactions)

```mermaid
sequenceDiagram
  participant App as Investor App
  participant API as Mac4Backend
  participant Digio as Digio (pending)

  App->>API: POST /unlisted-shares/:id/quote
  API-->>App: ratePerShare, totalAmount

  App->>API: POST /transactions/initiate
  Note over App,API: unlistedShareId, quantity
  API-->>App: transaction (pending), quote, nextStep: signature

  App->>Digio: Signature flow (not implemented)
  Digio-->>App: Callback

  App->>API: POST /transactions/:id/status
  Note over App,API: status: success | failed | cancelled
  API-->>App: Updated transaction
```

### Initiate buy

**POST** `/api/investor/transactions/initiate`

```json
{
  "unlistedShareId": 1,
  "quantity": 10,
  "remarks": "Optional note"
}
```

**Response highlights:**

- `transaction` — created order (`status: pending`, `referenceNo`)
- `quote` — `quantity`, `ratePerShare`, `amount`, `appliedTier`, `settlementDate`
- `nextStep` — `{ type: "signature", provider: "digio" }` (placeholder)

### Update status (after signature / payment callback)

**POST** `/api/investor/transactions/:id/status`

```json
{
  "status": "success",
  "externalTxnId": "digio-123",
  "remarks": "Signature completed"
}
```

Allowed: `success`, `failed`, `cancelled`

### List / detail transactions

| Method | Endpoint |
|--------|----------|
| GET | `/api/investor/transactions?page=1&limit=10` |
| GET | `/api/investor/transactions/:id` |

---

## 8. Backend file map

| Path | Purpose |
|------|---------|
| `src/modules/admin/controllers/unlistedSharesController.js` | Admin CRUD handlers |
| `src/modules/admin/services/unlistedSharesService.js` | Business logic, `unlisted_shares` queries |
| `src/modules/admin/controllers/companyPriceHistoryController.js` | Chart admin API |
| `src/modules/admin/services/companyPriceHistoryService.js` | Price history upsert/list |
| `src/modules/investor/controllers/unlistedShares.controller.js` | Investor read + quote + chart |
| `src/modules/investor/services/unlistedShares.service.js` | Investor unlisted share logic |
| `src/modules/investor/controllers/transactions.controller.js` | Buy flow |
| `src/modules/investor/services/transactions.service.js` | Transaction create/status |
| `src/modules/admin/admin.routes.js` | Route registration |
| `src/modules/investor/investor.routes.js` | Route registration |

---

## 9. Postman collection

Import: `macforr-backend/postman/Macforr-Backend.postman_collection.json`

**Investor folder structure:**

- Signup
- Auth
- Profile
- **Unlisted Shares** — list, detail, pricing, price history, quote
- Insights
- Transactions — initiate, list, detail, update status

**Admin:** use `Unlisted Shares — list/create/get/update/delete` requests under Admin.

**Variables:** set `baseUrl`, `accessToken` after admin/investor login.

---

## 10. Local development checklist

```bash
# Terminal 1 — Backend
cd macforr-backend
npm install
cp .env.example .env   # configure DB_*
npm run migrate
npm run seed
npm run dev            # default :5000

# Terminal 2 — Admin
cd macforr-admin
npm install
npm run dev            # default :3000
```

1. Login as admin → `POST /api/admin/login`
2. Create sector → Masters → Sectors
3. Create company → Masters → Companies
4. Create unlisted share → Masters → Unlisted Shares → Add
5. (Optional) Seed price history via `PUT /api/admin/companies/:id/price-history`
6. Login as investor → test `GET /api/investor/unlisted-shares`
7. Test buy → quote → initiate → status update

---

## 11. Implementation status

| Area | Status |
|------|--------|
| Sectors & companies masters | Done |
| Unlisted shares CRUD (admin) | Done |
| Tiered pricing | Done |
| Investor list / detail / pricing / quote | Done |
| Price history chart API | Done |
| Insights on detail | Done |
| Transaction initiate + list + status update | Done |
| Admin transaction monitor (read-only) | Done |
| Digio signature integration | Pending |
| Payment gateway capture | Pending |
| Admin transaction status actions (write) | Pending |

---

## 12. Pending integrations

1. **Digio** — webhook + store `external_txn_id` / signature status on transaction
2. **Payment gateway** — capture payment after successful signature
3. **Admin transaction actions** — allow admin to mark success/failed from detail page

---

## 13. Troubleshooting

| Issue | Fix |
|-------|-----|
| `404` on `/api/admin/unlisted-shares` | Restart `npm run dev` in backend after route changes |
| `401 Unauthorized` | Set `accessToken` in Postman or login again |
| `companyId is required` | Link share to a company when creating |
| Empty chart on detail | Run price history seeder or admin upsert for that company |
| Old `/masters/assets` bookmarks | Use `/masters/unlisted-shares` (legacy redirects removed) |

---

*Last updated: reflects `unlisted_shares` table rename and `/unlisted-shares` API paths.*
