import type { Metadata } from "next";
import { IBM_Plex_Mono, Newsreader, Noto_Sans, Noto_Sans_Devanagari } from "next/font/google";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import "@bhetly/design-system/tokens.css";
import "./globals.css";
import { SkipLink } from "@bhetly/design-system";
import { getSiteUrl } from "@/lib/site";
import { OrganizationJsonLd } from "@/features/layout/OrganizationJsonLd";
import { SiteHeader } from "@/features/layout/SiteHeader";
import { ReferralCapture } from "@/features/auth/ReferralCapture";
import { THEME_COOKIE_NAME, isValidTheme } from "@/features/theme/config";
import { Providers } from "./providers";

const SITE_NAME = "Bhetly";
const SITE_DESCRIPTION = "Anonymous one-to-one video and text chat for people in Nepal.";

const notoSans = Noto_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-devanagari",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE_NAME} · Anonymous chat for Nepal`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} · Anonymous chat for Nepal`,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} · Anonymous chat for Nepal`,
    description: SITE_DESCRIPTION,
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const cookieStore = await cookies();
  const requestedTheme = cookieStore.get(THEME_COOKIE_NAME)?.value;
  const theme =
    requestedTheme !== undefined && isValidTheme(requestedTheme) ? requestedTheme : undefined;

  return (
    <html
      lang={locale}
      data-theme={theme}
      className={`${notoSans.variable} ${notoSansDevanagari.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <OrganizationJsonLd />
        <NextIntlClientProvider messages={messages}>
          <Providers>
            <Suspense fallback={null}>
              <ReferralCapture />
            </Suspense>
            <SkipLink />
            <SiteHeader />
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
