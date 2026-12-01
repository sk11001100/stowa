import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const site =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100");

const description = "Turn a packing list into a 3D container load plan that unloads in order. Reads PDFs, spreadsheets and photos in your browser.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Stowa · 3D load planning from a packing list", template: "%s · Stowa" },
  description,
  openGraph: { type: "website", siteName: "Stowa", title: "Stowa · 3D load planning from a packing list", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#08090b", colorScheme: "dark" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
