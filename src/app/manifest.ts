import type { MetadataRoute } from "next";

/** Lets the app be installed to a phone's home screen and open without browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ThaiSonArt",
    short_name: "ThaiSonArt",
    description: "Quản lý đơn hàng bảng hiệu, băng rôn, decal",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f4f5",
    theme_color: "#f4f4f5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
