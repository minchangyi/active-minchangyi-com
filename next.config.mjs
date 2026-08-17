/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: `npm run build` writes a plain folder of HTML/CSS/JS
  // into ./out, which Firebase Hosting serves directly. No server needed.
  output: 'export',

  // Firebase serves /about as /about/index.html, so we need trailing slashes.
  trailingSlash: true,

  images: {
    // Static export can't run Next's image optimizer.
    unoptimized: true,
  },
};

export default nextConfig;
