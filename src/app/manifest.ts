import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jessss",
    short_name: "Jessss",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f4",
    theme_color: "#17352b",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
