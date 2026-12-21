import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { AdminShortcut } from "@/components/layout/AdminShortcut";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sirunalli — Homemade Essentials",
  description: "Minimalist marketplace for authentic homemade food products.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF7F2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="font-sans bg-background text-foreground antialiased">
        <AdminShortcut />
        {children}
      </body>
    </html>
  );
}
