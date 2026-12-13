import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import "@nepchat/design-system/tokens.css";
import "@nepchat/design-system/styles.css";
import "@nepchat/components/styles.css";
import "./globals.css";

const SITE_NAME = "NepChat";

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — Anonymous chat for Nepal`,
    template: `%s · ${SITE_NAME}`,
  },
  description: "Anonymous one-to-one video and text chat for people in Nepal. 18+ only.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
