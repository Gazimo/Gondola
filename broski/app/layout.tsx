import "./globals.css";
import type { Metadata, Viewport } from "next";
import AuthEvents from "@/components/AuthEvents";
import { CurrencyProvider } from "@/lib/currency";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://gondola-green-one.vercel.app"),
  title: "Gondola · group ski-trip planner",
  description: "Everyone fills a 2-minute survey, Gondola ranks 215 Alpine resorts for your crew, and the captain picks. Then flights, costs, live snow and crew cards in one place.",
  openGraph: {
    title: "Gondola · plan the group ski trip without the endless chat",
    description: "A 2-minute survey for each rider, a resort ranking for the crew, and the captain picks. Free.",
    type: "website", siteName: "Gondola",
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light", themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500&display=swap" />
      </head>
      <body><CurrencyProvider>{children}</CurrencyProvider><AuthEvents /></body>
    </html>
  );
}
