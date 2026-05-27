# Macforr — Project Setup

## Quick start

### Frontend (Mac4Admin)

```bash
cd macforr-admin
npm install
npm run dev
```

Runs at `http://localhost:3000`

### Backend (Mac4Backend)

```bash
cd macforr-backend
npm install
npm run migrate
npm run seed
npm run dev
```

Runs at `http://localhost:5000` (see `.env` for `PORT`)

---

## Documentation

| Guide | Description |
|-------|-------------|
| **[UNLISTED_SHARES.md](./UNLISTED_SHARES.md)** | **Complete Unlisted Shares flow** — DB schema, admin UI, BFF, backend & investor APIs, buy flow, Postman, troubleshooting |

For Unlisted Shares specifically (masters, pricing tiers, investor APIs, transactions), use **UNLISTED_SHARES.md** as the single source of truth.

---

## Postman

Collection: `macforr-backend/postman/Macforr-Backend.postman_collection.json`

Set collection variables: `baseUrl`, `accessToken`, `signupToken` (investor signup).
