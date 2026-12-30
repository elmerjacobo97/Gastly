import { ESKALA_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Family signature: identical in every Eskala product, so it ignores the product theme. */
const ESKALA_COLORS = {
  tile: "#131312",
  steps: "#f0eee8",
  topStep: "#f4b740",
} as const;

type EskalaSignatureProps = {
  showAuthor?: boolean;
  className?: string;
};

export function EskalaSignature({
  showAuthor = false,
  className,
}: EskalaSignatureProps) {
  return (
    <a
      href={ESKALA_URL}
      aria-label="Eskala, por Elmer Jacobo"
      className={cn(
        "inline-flex items-center gap-2 rounded-md text-sm outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <svg viewBox="0 0 128 128" className="size-6 shrink-0" aria-hidden="true">
        <rect width="128" height="128" rx="28" fill={ESKALA_COLORS.tile} />
        <path
          fill={ESKALA_COLORS.steps}
          d="M38.5 55.5h51v17h-51zM30 81h51v17h-51z"
        />
        <path fill={ESKALA_COLORS.topStep} d="M47 30h51v17h-51z" />
      </svg>
      <span className="font-heading group-data-[collapsible=icon]:hidden">
        Eskala
      </span>
      {showAuthor && (
        <span className="text-muted-foreground">por Elmer Jacobo</span>
      )}
    </a>
  );
}
