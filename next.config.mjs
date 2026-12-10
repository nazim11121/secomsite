// Next.js config. URLs are unchanged from the old static site: /, /studio.html, /admin (and /admin/), /index.html, /api?action=...
const runtimeFiles = ['./lib.js', './admin.js', './views/**', './data/**', './public/assets/js/i18n.js', './public/assets/img/*.jpg'];
export default {
  poweredByHeader: false,
  images: {
    formats: ['image/webp'],
    qualities: [75],
    deviceSizes: [640, 828, 1080, 1200],
    imageSizes: [256, 384],
    minimumCacheTTL: 604800,
    localPatterns: [{ pathname: '/assets/img/**' }]
  },
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return { beforeFiles: [{ source: '/index.html', destination: '/' }, { source: '/admin/', destination: '/admin' }], afterFiles: [], fallback: [] };
  },
  outputFileTracingIncludes: { '/api': runtimeFiles, '/p/[id]': runtimeFiles, '/track': runtimeFiles, '/[gender]': runtimeFiles, '/[gender]/[type]': runtimeFiles, '/sitemap.xml': runtimeFiles, '/': runtimeFiles, '/studio.html': runtimeFiles, '/admin': runtimeFiles, '/bn': runtimeFiles, '/about': runtimeFiles, '/bn/about': runtimeFiles, '/orders': runtimeFiles, '/contact': runtimeFiles, '/bn/contact': runtimeFiles, '/bn/orders': runtimeFiles, '/bn/[gender]': runtimeFiles, '/bn/[gender]/[type]': runtimeFiles, '/bn/p/[id]': runtimeFiles }
};
