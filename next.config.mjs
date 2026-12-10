// Next.js config. URLs are unchanged from the old static site: /, /studio.html, /admin (and /admin/), /index.html, /api?action=...
const runtimeFiles = ['./lib.js', './admin.js', './views/**', './data/**', './public/assets/js/i18n.js', './public/assets/img/*.jpg'];
export default {
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return { beforeFiles: [{ source: '/index.html', destination: '/' }, { source: '/admin/', destination: '/admin' }], afterFiles: [], fallback: [] };
  },
  outputFileTracingIncludes: { '/api': runtimeFiles, '/p/[id]': runtimeFiles, '/track': runtimeFiles, '/[gender]': runtimeFiles, '/[gender]/[type]': runtimeFiles, '/sitemap.xml': runtimeFiles, '/': runtimeFiles, '/studio.html': runtimeFiles, '/admin': runtimeFiles }
};
