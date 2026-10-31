import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack(config) {
    // pdf.js has an optional Node-only "canvas" dependency; the browser build never needs it.
    config.resolve.alias = { ...config.resolve.alias, canvas: false };
    return config;
  },
};

export default nextConfig;
