import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Học cùng",
    short_name: "Học cùng",
    description: "Người bạn học AI, không bịa đáp án.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F6FB",
    theme_color: "#7C3AED",
    lang: "vi",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
