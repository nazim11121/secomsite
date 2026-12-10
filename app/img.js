// Resized WebP versions of the product photos via the built-in Next.js image optimizer (/_next/image).
export const oimg = (src, w) => '/_next/image?url=' + encodeURIComponent('/' + src) + '&w=' + w + '&q=75';
// attributes for an <img>: responsive WebP with a fallback to the original file if the optimizer is unavailable
export function imgAttrs(src, sizes, widths = [384, 640]) {
  return 'src="' + oimg(src, widths[0]) + '" srcset="' + widths.map((w) => oimg(src, w) + ' ' + w + 'w').join(', ') + '" sizes="' + sizes + '" ' +
    "onerror=\"this.onerror=null;this.removeAttribute('srcset');this.src='/" + src + "'\"";
}
