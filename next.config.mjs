/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // External game-provider / CDN thumbnails are loaded with plain <img> tags,
  // so no remote image domain config is required.
};

export default nextConfig;
