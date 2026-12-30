import { ImageResponse } from "next/og";

import {
  BRAND_COLORS,
  BRAND_MARK_EDGE_PATH,
  BRAND_MARK_FACE_PATH,
  BRAND_MARK_VIEW_BOX,
} from "@/lib/brand-mark";

type BrandIconOptions = {
  size: number;
  rounded?: boolean;
};

export function renderBrandIcon({ size, rounded = false }: BrandIconOptions) {
  return new ImageResponse(
    <div
      style={{
        background: BRAND_COLORS.canvas,
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: rounded ? `${size * 0.22}px` : "0px",
      }}
    >
      <svg
        width={size * 0.56}
        height={size * 0.56}
        viewBox={BRAND_MARK_VIEW_BOX}
      >
        <path fill={BRAND_COLORS.text} d={BRAND_MARK_FACE_PATH} />
        <path fill={BRAND_COLORS.accent} d={BRAND_MARK_EDGE_PATH} />
      </svg>
    </div>,
    { width: size, height: size },
  );
}
