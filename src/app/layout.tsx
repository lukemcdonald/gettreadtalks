import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { Analytics } from '@vercel/analytics/next';
import { ThemeProvider } from 'next-themes';
import { Inter } from 'next/font/google';

import { SiteWebMcpTools } from '@/app/_components/site-webmcp-tools';
import { AnalyticsProvider } from '@/components/analytics-provider';
import { AuthProvider } from '@/components/auth-provider';
import { ErrorBoundary } from '@/components/error-boundary';
import { SiteFooter } from '@/components/site-footer/site-footer';
import { SkipNavLink } from '@/components/site-header/navigation/skip-nav-link';
import { SiteHeader } from '@/components/site-header/site-header';
import '@/assets/styles.css';
import { ToastProvider } from '@/components/ui/primitives/toast';
import { getSiteLanguage, site } from '@/configs/site';
import { DEFAULT_SHARE_IMAGE } from '@/lib/metadata';
import { cn } from '@/utils';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  description: site.metaDescription,
  metadataBase: new URL(site.url),
  openGraph: {
    images: [DEFAULT_SHARE_IMAGE],
    locale: site.locale,
    siteName: site.name,
    type: 'website',
    url: site.url,
  },
  robots: {
    follow: true,
    googleBot: {
      follow: true,
      index: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
    index: true,
  },
  title: {
    default: site.name,
    template: `%s | ${site.name}`,
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { color: site.themeColor.light, media: '(prefers-color-scheme: light)' },
    { color: site.themeColor.dark, media: '(prefers-color-scheme: dark)' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      className={cn('h-full', inter.variable)}
      lang={getSiteLanguage()}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground flex min-h-full flex-col bg-cover">
        <ErrorBoundary>
          <ThemeProvider attribute="class" disableTransitionOnChange>
            <AuthProvider>
              <AnalyticsProvider>
                <ToastProvider>
                  <SkipNavLink href="#main" />
                  <SiteHeader />
                  <main
                    className="flex-1 py-6 sm:py-8 md:py-10 lg:py-12"
                    id="main"
                  >
                    {children}
                  </main>
                  <SiteFooter />
                </ToastProvider>
              </AnalyticsProvider>
              <SiteWebMcpTools />
            </AuthProvider>
          </ThemeProvider>
        </ErrorBoundary>
        {process.env.NEXT_PUBLIC_VERCEL_ENV === 'production' && (
          <Analytics debug={false} />
        )}
      </body>
    </html>
  );
}
