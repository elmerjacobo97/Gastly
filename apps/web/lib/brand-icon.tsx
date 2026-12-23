import { ImageResponse } from "next/og";

type BrandIconOptions = {
  size: number;
  rounded?: boolean;
};

export function renderBrandIcon({ size, rounded = false }: BrandIconOptions) {
  return new ImageResponse(
    <div
      style={{
        background: "#0a0a09",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: rounded ? `${size * 0.22}px` : "0px",
      }}
    >
      <span
        style={{
          color: "#e8dcc0",
          fontSize: `${size * 0.56}px`,
          fontWeight: 700,
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          lineHeight: 1,
        }}
      >
        G
      </span>
    </div>,
    { width: size, height: size },
  );
}
