# SEO checklist (VESTIA)

## Already in the code
- Server-rendered HTML for home, `/p/<id>`, `/women`, `/men`, `/kids`, `/<gender>/<type>`.
- Title, meta description, canonical, Open Graph on each page type.
- JSON-LD: Organization + WebSite + ItemList (home), CollectionPage + BreadcrumbList (categories), Product + BreadcrumbList (products).
- `/sitemap.xml` (home, categories, studio, track, every product) and `/robots.txt` (blocks `/admin`, `/api`).
- Product photos served as resized WebP; `public/favicon.svg`.

## You must do (cannot be automated from code)
1. **Set env vars on Vercel** (Project → Settings → Environment Variables), then redeploy:
   - `SITE_URL` = your final public URL, no trailing slash (custom domain if you have one, else `https://secomsite-two.vercel.app`). Drives canonical, sitemap, robots, JSON-LD.
   - `GOOGLE_SITE_VERIFICATION` = the token from Search Console (HTML tag method; only the `content` value).
   - `BING_SITE_VERIFICATION` = token from Bing Webmaster Tools (optional).
2. **Search Console** (search.google.com/search-console): add the property (URL prefix) → verify via the meta tag → Sitemaps → submit `sitemap.xml`.
3. **Check** with the URL Inspection tool on `/`, one `/p/<id>`, and `/women`; test structured data with Google's Rich Results Test.
4. **Write real descriptions** for every product in Admin (2–4 sentences: fabric, fit, care). Empty ones use a generic auto-text, which ranks poorly.
5. **Persistent data**: on Vercel the DB is ephemeral (`/tmp`), so admin edits (descriptions, products) can reset. Move to a persistent DB before relying on it.

## Known gaps
- English-only crawlable text (no `/bn` pages).
- Rich-result eligibility for Product also benefits from real reviews/ratings; the markup currently carries only price and availability.
- Rankings take weeks; nothing here guarantees position.
