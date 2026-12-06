# VESTIA — photo-first fashion store with free face-only AI try-on (Node)

## Run locally
```
node server.js        # Node >= 22.13, no npm install needed
```
Open http://localhost:3000

- `public/` static site (index.html, assets). `lib.js` is the API (`/api?action=products|reviews|review|order|tryon`). `server.js` is the local server, `api/index.js` the Vercel entry.
- **Products & reviews:** SQLite via Node's built-in `node:sqlite`. DB `data/vestia.db` is auto-built from `data/catalog.json` and `data/reviews_seed.json` (demo reviews, fictional names) on first run.
- **Orders:** appended as one JSON object per line to `data/orders.txt` (JSON Lines). Prices are taken from the DB, never the client. Contains customer details, so it is git-ignored and not under `public/`.
- **Try-on:** face is sent to the free Hugging Face Space `tonyassi/face-swap`. Env vars: `HF_TOKEN`, `SWAP_SPACE`, `TRYON_LIMIT` (per IP per hour, default 8).
- Customer avatars for review cards: `public/assets/img/customers/customers.json`.

## Vercel
`vercel.json` serves `public/` and runs `api/index.js`. **Vercel's filesystem is read-only/ephemeral**: on Vercel the SQLite file and `orders.txt` live in `/tmp` and are lost on cold starts, so orders and new reviews do NOT persist there. For real persistence use a host with a disk (Render/Railway with disk, VPS) or a remote DB (e.g. Turso).

`legacy-php/` is the old PHP/MySQL version (kept for reference).

## Limits
- **Licence:** face-swap models (InsightFace/inswapper) are research / non-commercial. Demo only.
- Shared free quota can run out; the Space can change or disappear.
- Result keeps the model's body and garment; it shows the garment with your face, not fit.
- Privacy: the face photo leaves the device (server -> Hugging Face), not stored by this app. Add consent wording.
- Checkout is mock; `$` hard-coded. Photo credits: `CREDITS.md`.
