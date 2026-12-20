import type { MetadataRoute } from "next";
import { brandIcons } from "@/lib/brand";
import { getBrand } from "@/server/brand";

/** Lets the app be installed to a phone's home screen and open without browser bars. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const brand = await getBrand();
  const icons = brandIcons(brand);
  // A new logo has new URLs, which is what tells Android to refresh the
  // installed app's icon.
  return {
    id: "/",
    name: brand.name,
    short_name: brand.name,
    description: "Quản lý đơn hàng bảng hiệu, băng rôn, decal",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f4f5",
    theme_color: "#f4f4f5",
    icons: [
      { src: icons.icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icons.icon512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icons.maskable512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
