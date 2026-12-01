import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalyticsEvents } from "@/components/analytics-events";
import { GoogleAnalytics } from "@/components/google-analytics";
import { siteConfig } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  applicationName: siteConfig.searchName,
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.searchName}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: siteConfig.authors,
  creator: siteConfig.name,
  publisher: siteConfig.name,
  category: "Sports",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ja_JP",
    siteName: siteConfig.searchName,
    title: siteConfig.searchName,
    description: siteConfig.description,
    url: siteConfig.siteUrl,
    images: [{ url: "/social/tasuki-card.png", width: 1200, height: 630, alt: siteConfig.searchName }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.searchName,
    description: siteConfig.description,
    images: ["/social/tasuki-card.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <GoogleAnalytics measurementId={measurementId} />
        <Suspense fallback={null}>
          <AnalyticsEvents />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
