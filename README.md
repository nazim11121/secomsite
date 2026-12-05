# secomsite

# VESTIA: photo-first fashion store with free face-only AI try-on

Run: start WAMP, open http://localhost/secomsite/ . DB `secomsite` (MySQL root, no password) and the 31 products in `catalog.php` are auto-created on first load. Photos: `assets/img/` (credits in `CREDITS.md`).

## Try-on (face only)
Product → "Try on with my face" → customer adds a selfie (cropped in the browser, kept in the session) → `tryon_swap.php` sends the face and that product's photo to the free public Hugging Face Space **tonyassi/face-swap** (`/gradio_api/call/swap_faces`) → the customer's face is swapped onto the model in the product photo, blended for lighting/angle. Tested through the UI: about 6–16 s, no full-body photo needed.
- Hidden for products where the model's face is not visible (`heads.json` entry is `null`: dress-1, tshirt-6).
- If the AI fails (quota/Space down/no face found) an error shows, and a button offers the old on-device quick preview (`composite()` in `assets/js/app.js`, head positions in `assets/img/heads.json`).
- Options in `secrets.php`: `swap_space`, `hf_token`, `tryon_limit_per_session`.

## Limits
- **Licence:** the face-swap models (InsightFace/inswapper) are research / non-commercial. Fine for a demo, **not for a real paid store**. For production use a commercially licensed service.
- Shared free quota can run out; the Space can change or disappear (then `tryon_swap.php` returns a clear error).
- The result keeps the **model's body, pose and the exact garment**: it shows how the garment looks with your face, not how it fits your body. Different gender/age than the model can look odd.
- Privacy: the customer's face photo leaves the device (your server → Hugging Face). Not stored by this app. Add consent wording, especially for children.
- Other tried options: full-body AI try-on via HF IDM-VTON worked (non-commercial too) but needs a full-body photo; xAI (`tryon.php`) needs a valid paid key; Pollinations has no usable photo-edit API; self-hosting is impossible on this PC (no NVIDIA GPU).
- Checkout is mock; `$` hard-coded.
