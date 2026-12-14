import { config as loadDotenv } from "dotenv";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const API_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
loadDotenv({ path: resolve(API_ROOT, ".env"), quiet: true });

const devUrl = process.env.DATABASE_URL;
if (!devUrl) {
  console.error("DATABASE_URL is not set - copy .env.example to .env first");
  process.exit(1);
}

const testUrl = devUrl.replace(/^(postgresql:\/\/[^/]+\/)([^/?]+)/, "$1$2_test");

const result = spawnSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: testUrl, DIRECT_URL: testUrl },
});

process.exit(result.status ?? 1);
