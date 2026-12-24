import type { NextConfig } from "next";

// SVGR's defaults, except that icons keep their viewBox. Without it an icon
// shown smaller than it was drawn is cropped instead of scaled down.
const svgr = {
  loader: "@svgr/webpack",
  options: {
    svgoConfig: {
      plugins: [
        { name: "preset-default", params: { overrides: { removeViewBox: false } } },
        "prefixIds",
      ],
    },
  },
};

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.ngrok-free.app"],
  /* config options here */
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: [svgr],
    });
    return config;
  },
    
    turbopack: {
      rules: {
        '*.svg': {
          loaders: [svgr],
          as: '*.js',
        },
      },
    },
  
};

export default nextConfig;
