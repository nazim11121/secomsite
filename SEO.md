# SEO checklist (VESTIA)

## Already in the code
- Server-rendered HTML for home, `/p/<id>`, `/women`, `/men`, `/kids`, `/<gender>/<type>`.
- Title, meta description, canonical, Open Graph on each page type.
- Bangla versions of every page under `/bn` (`/bn`, `/bn/women/saree`, `/bn/p/1` ...) with hreflang links between languages and both listed in the sitemap.
- Every page has title, description, canonical, Open Graph and Twitter tags; pages without their own photo use `/og-default.png`. `/track` is `noindex`.
- JSON-LD: Organization + WebSite + ItemList (home), CollectionPage + BreadcrumbList (categories), Product + BreadcrumbList (products).
- `/sitemap.xml` (home, categories, studio, track, every product) and `/robots.txt` (blocks `/admin`, `/api`).
- Product photos served as resized WebP; `public/favicon.svg`.

## You must do (cannot be automated from code)
1. **Set env vars on Vercel** (Project → Settings → Environment Variables), then redeploy:
   - `SITE_URL` = your final public URL, no trailing slash (custom domain if you have one, else `https://secomsite-two.vercel.app`). Drives canonical, sitemap, robots, JSON-LD.
   - `GOOGLE_SITE_VERIFICATION` = the token from Search Console (HTML tag method; only the `content` value).
   - `RATING_MARKUP` = `1` only when the product reviews are REAL. Star ratings are left out of Google markup by default because the current reviews are demo seed data (fake ratings in structured data can lead to a manual penalty).
   - `BING_SITE_VERIFICATION` = token from Bing Webmaster Tools (optional).
2. **Search Console** (search.google.com/search-console): add the property (URL prefix) → verify via the meta tag → Sitemaps → submit `sitemap.xml`.
3. **Check** with the URL Inspection tool on `/`, one `/p/<id>`, and `/women`; test structured data with Google's Rich Results Test.
4. **Write real descriptions** for every product in Admin (2–4 sentences: fabric, fit, care). Empty ones use a generic auto-text, which ranks poorly.
5. **Persistent data**: on Vercel the DB is ephemeral (`/tmp`), so admin edits (descriptions, products) can reset. Move to a persistent DB before relying on it.

## Known gaps
- Bangla pages translate the head, product list, footer, product pages and filters; the home hero/section copy is still English in the raw HTML (the app switches it to Bangla in the browser).
- Star ratings need real reviews (see `RATING_MARKUP`). Markup otherwise carries price, availability, brand and SKU.
- Rankings take weeks; nothing here guarantees position.
