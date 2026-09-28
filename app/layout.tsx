import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { InstallPrompt } from "@/components/pwa/install-prompt";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { COLLEGE } from "@/lib/config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${COLLEGE.shortName} Campus Venue Booking`,
    template: `%s · ${COLLEGE.shortName} Venue Booking`,
  },
  description: `Request and manage auditoriums, seminar halls, labs and classrooms at ${COLLEGE.name}.`,
  icons: { icon: "/app-icon.svg", apple: "/app-icon.svg" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: `${COLLEGE.shortName} Venues`,
  },
};

export const viewport: Viewport = {
  themeColor: "#4338ca",
  viewportFit: "cover",
};

/**
 * The root layout owns the two things every screen shares: the header (which
 * knows who is signed in) and the footer. Pages only render their own content.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
        <InstallPrompt />
        <SiteFooter />
      </body>
    </html>
  );
}
