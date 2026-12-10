# VESTIA — photo-first fashion store with AI try-on (Next.js)

## Run locally
```
npm install
npm run dev           # Node >= 22.13, http://localhost:3000
# production: npm run build && npm start
```
Open http://localhost:3000

- Next.js (App Router + one Pages API route). URLs are unchanged from the old static site: `/`, `/index.html`, `/studio.html`, `/admin` (and `/admin/`), `/api?action=...`. Page templates live in `views/` and are served by route handlers in `app/` (home is server-rendered with product cards + JSON-LD for SEO; `assets/js/app.js` takes over in the browser). Static files are in `public/`. `lib.js` is the API (`/api?action=products|reviews|review|order|tryon|vton`), mounted by `pages/api/index.js`; it is loaded with plain Node `require` (see `app/server-lib.js`) because it uses `node:sqlite`.
- **Products & reviews:** SQLite via Node's built-in `node:sqlite`. DB `data/vestia.db` is auto-built from `data/catalog.json` and `data/reviews_seed.json` (demo reviews, fictional names) on first run.
- **Orders:** appended as one JSON object per line to `data/orders.txt` (JSON Lines). Prices are taken from the DB, never the client. Contains customer details, so it is git-ignored and not under `public/`.
- **Full-face try-on (on-device, no AI service):** for the 29 products whose model face is clearly visible (`data/tryon.json`), the customer's face REPLACES the model's whole face; the visible body skin is re-toned to the customer's skin colour (optional checkbox) and the garment colour can be changed. Uses pre-built segmentation masks in `public/assets/img/masks/` (MediaPipe selfie_multiclass, Apache-2.0) built once by `node tools/build-masks.js` (needs `npm i --no-save puppeteer-core`, internet, server running). Renderer: `public/assets/js/tryon-local.js`. Nothing leaves the device.
- **AI blend (fallback for products without a mask):** face is sent to the free Hugging Face Space `tonyassi/face-swap`. Env vars: `HF_TOKEN`, `SWAP_SPACE`, `TRYON_LIMIT` (per IP per hour, default 8).
- Customer avatars for review cards: `public/assets/img/customers/customers.json`.

## Vercel
`vercel.json` pins the framework to Next.js (set env vars in the Vercel dashboard). **Vercel's filesystem is read-only/ephemeral**: on Vercel the SQLite file and `orders.txt` live in `/tmp` and are lost on cold starts, so orders and new reviews do NOT persist there. For real persistence use a host with a disk (Render/Railway with disk, VPS) or a remote DB (e.g. Turso).

`legacy-php/` is the old PHP/MySQL version (kept for reference).

## Limits
- **Licence:** face-swap models (InsightFace/inswapper) are research / non-commercial. Demo only.
- Shared free quota can run out; the Space can change or disappear.
- Result keeps the model's body and garment; it shows the garment with your face, not fit.
- Privacy: the face photo leaves the device (server -> Hugging Face), not stored by this app. Add consent wording.
- Checkout is mock; `$` hard-coded. Photo credits: `CREDITS.md`.

## Admin panel
`/admin` (e.g. http://localhost:3000/admin). Single admin from environment variables `ADMIN_EMAIL` / `ADMIN_PASSWORD` (put them in a git-ignored `.env`, see `.env.example`; never commit them). Manage products (add/edit/delete, Women/Men/Kids, kind, price, tag, **Featured**, **Visible** switch, image upload), product kinds (Saree, Burkha, Bag… with sizes and Bangla names), view/export orders, delete reviews. After the first run the database (`data/vestia.db`) is the source of truth; `data/catalog.json` is only the first-run seed. Uploads go to `public/assets/img/uploads/`. **Needs a writable disk** (your PC / VPS); on Vercel changes would not persist.

## Shop features (env vars in `.env` / Vercel)
- **WhatsApp / Messenger ordering:** set `WHATSAPP_NUMBER` (digits with country code, e.g. 8801XXXXXXXXX) and/or `MESSENGER_LINK` (https://m.me/yourpage). Buttons appear on the product popup, product page and cart.
- **Order tracking:** `/track` (order number + the email or phone used). Status is set in Admin → Orders (Pending / Confirmed / Shipped / Delivered / Cancelled) and stored in `data/order-status.json`. Like `orders.txt` this is local-only: on Vercel it lives in `/tmp` and is lost on cold starts.
- **Order emails (optional):** `RESEND_API_KEY` + `MAIL_FROM` (a verified Resend sender). Skipped silently when unset.
- **Size guide:** `data/sizeguide.json` (approximate standard inch charts, replace with your own).
- **Product pages:** `/p/<id>` (server-rendered, Open Graph + JSON-LD), listed in `/sitemap.xml`. Set `SITE_URL` for the sitemap/robots domain.
- **Free-delivery progress bar (optional):** set `FREE_DELIVERY_OVER` (USD, e.g. 300) to show "Add $X more for free delivery" in the cart. It is only a message; set your real delivery policy accordingly.

## Storefront UX extras (`public/assets/js/extras.js`, `extras.css`, `looks.js`)
Wishlist (♡), shop filters + more sort options, product photo gallery (Admin → product → *Extra photos*), "Find my style" quiz, motion (skeleton/fade-in/scroll reveal, auto-off with *reduced motion*), sticky add-to-cart bar on phones, recently viewed + "goes well with", compare (up to 3), share a try-on look and a *My looks* history (saved only in the visitor's browser). The quiz occasion/pairing tables (`OCC`, `COMP` in `extras.js`) are simple heuristics: edit them to match your catalogue. `extras.js` talks to `app.js` only through `window.VESTIA`.
