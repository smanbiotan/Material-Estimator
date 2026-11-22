import type { Metadata, Viewport } from "next";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

// Every page reads the SQLite database, so render on request (never at build time).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Material Cost Estimator", template: "%s · Material Cost Estimator" },
  description: "Quantity takeoff, price adjustments and budget reports for construction projects.",
  applicationName: "Material Cost Estimator",
  appleWebApp: { capable: true, title: "Estimator", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#d97706",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <RegisterSW />
        <Nav />
        <main className="mx-auto max-w-7xl px-4 py-4 sm:py-6">{children}</main>
      </body>
    </html>
  );
}
