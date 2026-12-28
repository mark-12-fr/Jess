import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { Shell } from "@/components/Shell";
import "./globals.css";

const sans = localFont({ src: "./fonts/HankenGrotesk.woff2", weight: "400 700", variable: "--font-hanken" });
const display = localFont({ src: "./fonts/Marcellus.woff2", weight: "400", variable: "--font-marcellus" });

export const metadata: Metadata = {
  title: "Jessss",
  description: "Private practice space for client outreach and conversations",
  icons: { icon: "/icon.svg" },
  appleWebApp: { capable: true, title: "Jessss" },
};

export const viewport: Viewport = { themeColor: "#17352b", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <Shell>
          <Suspense>{children}</Suspense>
        </Shell>
      </body>
    </html>
  );
}
