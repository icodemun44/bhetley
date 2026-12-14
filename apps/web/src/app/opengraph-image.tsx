import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Bhetly — Anonymous chat for Nepal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const logoData = await readFile(join(process.cwd(), "src/app/icon.svg"), "base64");
const logoSrc = `data:image/svg+xml;base64,${logoData}`;

export default async function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        width: "100%",
        height: "100%",
        background: "#FDFCF9",
      }}
    >
      <img src={logoSrc} width={220} height={220} alt="" />
      <span
        style={{
          fontSize: 120,
          fontWeight: 500,
          letterSpacing: "-0.03em",
          color: "#23262B",
        }}
      >
        Bhetly
      </span>
    </div>,
    { ...size },
  );
}
