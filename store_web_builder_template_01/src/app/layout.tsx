import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PageProgress } from "@/components/common/page-progress";
import { AppProviders } from "@/components/providers/app-providers";
import { getStoreConfig } from "@/services";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreConfig();
  return {
    title: {
      template: `%s | ${store.name}`,
      default: store.seo.metaTitle,
    },
    description: store.seo.metaDescription,
    keywords: store.seo.keywords,
    icons: { icon: store.faviconUrl ?? "/favicon.ico" },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const store = await getStoreConfig();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <PageProgress />
        <AppProviders storeCurrency={store.currency}>{children}</AppProviders>
      </body>
    </html>
  );
}
