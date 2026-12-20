import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { InstallPromptCatcher } from "@/components/install-prompt";
import { brandIcons } from "@/lib/brand";
import { getBrand } from "@/server/brand";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
});

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  const icons = brandIcons(brand);
  return {
    title: { default: brand.name, template: `%s · ${brand.name}` },
    description: "Quản lý đơn hàng bảng hiệu, băng rôn, decal",
    robots: { index: false, follow: false },
    icons: { icon: icons.favicon, apple: icons.apple180 },
    // Installed on an iPhone home screen: open full screen, under this name.
    appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#f4f4f5",
  // Lets env(safe-area-inset-*) report the iPhone home-indicator area, which
  // the bottom tab bar pads for.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas text-ink">
        <InstallPromptCatcher />
        {children}
      </body>
    </html>
  );
}
