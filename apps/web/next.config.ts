import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@nepchat/client",
    "@nepchat/components",
    "@nepchat/design-system",
    "@nepchat/hooks",
    "@nepchat/types",
    "@nepchat/utils",
  ],
};

export default withNextIntl(nextConfig);
