import { ESKALA_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

type EskalaSignatureProps = {
  className?: string;
};

/** Family signature: plain text in every Eskala product, never the Eskala logo. */
export function EskalaSignature({ className }: EskalaSignatureProps) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Producido por{" "}
      <a
        href={ESKALA_URL}
        className="rounded-sm text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        Eskala
      </a>
    </p>
  );
}
