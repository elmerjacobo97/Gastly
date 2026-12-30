import Image from "next/image";

import { ESKALA_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Both files are drawn on a pixel grid: only whole multiples of it stay sharp. */
const LOGO_SIZE = { width: 82, height: 19 };
const SYMBOL_SIZE = { width: 24, height: 24 };

type EskalaSignatureProps = {
  showAuthor?: boolean;
  className?: string;
};

/** Family signature: the same Eskala logo files in every Eskala product. */
export function EskalaSignature({
  showAuthor = false,
  className,
}: EskalaSignatureProps) {
  return (
    <a
      href={ESKALA_URL}
      aria-label="Eskala por Elmer Jacobo"
      className={cn(
        "inline-flex items-center gap-2 rounded-md text-sm outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <span className="shrink-0 group-data-[collapsible=icon]:hidden">
        <ThemedImage name="eskala-logo" {...LOGO_SIZE} />
      </span>
      <span className="hidden shrink-0 group-data-[collapsible=icon]:block">
        <ThemedImage name="eskala-symbol" {...SYMBOL_SIZE} />
      </span>
      {showAuthor && (
        <span className="text-muted-foreground">por Elmer Jacobo</span>
      )}
    </a>
  );
}

type ThemedImageProps = {
  name: "eskala-logo" | "eskala-symbol";
  width: number;
  height: number;
};

/** Each theme has its own file; the link already carries the accessible name. */
function ThemedImage({ name, ...size }: ThemedImageProps) {
  return (
    <>
      <Image
        src={`/brand/${name}-dark.svg`}
        alt=""
        {...size}
        className="hidden dark:block"
      />
      <Image
        src={`/brand/${name}-light.svg`}
        alt=""
        {...size}
        className="block dark:hidden"
      />
    </>
  );
}
