import type { MetadataRoute } from "next";

// An installed app opens straight on the report form.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "QualityPulse",
    short_name: "QualityPulse",
    description: "Report an incident or near-miss in under a minute.",
    id: "/report",
    start_url: "/report",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
