import {
  BRAND_COLORS,
  BRAND_MARK_EDGE_PATH,
  BRAND_MARK_FACE_PATH,
  BRAND_MARK_VIEW_BOX,
} from "@/lib/brand-mark";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
};

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox={BRAND_MARK_VIEW_BOX}
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
    >
      <path fill="currentColor" d={BRAND_MARK_FACE_PATH} />
      <path fill={BRAND_COLORS.accent} d={BRAND_MARK_EDGE_PATH} />
    </svg>
  );
}
