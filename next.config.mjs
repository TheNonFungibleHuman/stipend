/**
 * The docs have one home now: the published Docs7 site at https://stipend.docs7.io.
 * The in-app /docs pages are gone, so old links and bookmarks land there instead of
 * rendering a copy that can drift. 308 preserves the request method and tells search
 * engines the move is permanent.
 */
/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: '/docs', destination: 'https://stipend.docs7.io', permanent: true },
      // The in-app introduction page is the published site's home page.
      { source: '/docs/introduction', destination: 'https://stipend.docs7.io', permanent: true },
      { source: '/docs/:slug', destination: 'https://stipend.docs7.io/:slug', permanent: true },
    ];
  },
};

export default nextConfig;
