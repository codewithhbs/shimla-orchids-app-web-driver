/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true }, // images come from R2/CDN already as WebP
};
export default nextConfig;
