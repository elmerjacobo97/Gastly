import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import {
  BRAND_COLORS,
  BRAND_MARK_EDGE_PATH,
  BRAND_MARK_FACE_PATH,
  BRAND_MARK_VIEW_BOX,
} from "@/lib/brand-mark";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

const OG_PIXEL = "Geist Pixel";
const OG_SANS = "Geist";

/** Satori reads neither woff2 nor variable fonts, so share images load static .ttf files. */
async function loadOgFonts() {
  const [geistSans, geistPixel] = await Promise.all([
    readFile(join(process.cwd(), "assets/geist-sans-regular.ttf")),
    readFile(join(process.cwd(), "assets/geist-pixel-square.ttf")),
  ]);

  return [
    {
      name: OG_SANS,
      data: geistSans,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: OG_PIXEL,
      data: geistPixel,
      weight: 400 as const,
      style: "normal" as const,
    },
  ];
}

export default async function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: BRAND_COLORS.canvas,
        color: BRAND_COLORS.text,
        padding: "72px",
        fontFamily: OG_SANS,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
        <svg width={72} height={72} viewBox={BRAND_MARK_VIEW_BOX}>
          <path fill={BRAND_COLORS.text} d={BRAND_MARK_FACE_PATH} />
          <path fill={BRAND_COLORS.accent} d={BRAND_MARK_EDGE_PATH} />
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span
            style={{
              fontFamily: OG_PIXEL,
              fontSize: "42px",
              color: BRAND_COLORS.text,
            }}
          >
            {SITE_NAME}
          </span>
          <span style={{ color: BRAND_COLORS.textSecondary, fontSize: "24px" }}>
            Finanzas personales
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "28px",
          maxWidth: "900px",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: OG_PIXEL,
            fontSize: "76px",
            lineHeight: 1.05,
            fontWeight: 400,
            color: BRAND_COLORS.text,
          }}
        >
          Controla tu dinero sin perderte en hojas de cálculo
        </h1>
        <p
          style={{
            margin: 0,
            color: BRAND_COLORS.textSecondary,
            fontSize: "28px",
            lineHeight: 1.4,
          }}
        >
          {SITE_DESCRIPTION}
        </p>
      </div>
    </div>,
    {
      ...size,
      fonts: await loadOgFonts(),
    },
  );
}
