import Image from "next/image";

import { SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
};

/** One file per theme, at native size: other sizes blur the pixels. */
export function Logo({ className }: LogoProps) {
  return (
    <span className={cn("block shrink-0", className)}>
      <Image
        src="/brand/cash-logo-dark.svg"
        alt={SITE_NAME}
        width={87}
        height={28}
        className="hidden max-w-none dark:block"
      />
      <Image
        src="/brand/cash-logo-light.svg"
        alt={SITE_NAME}
        width={95}
        height={28}
        className="block max-w-none dark:hidden"
      />
    </span>
  );
}
