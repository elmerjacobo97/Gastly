import { BrandMark } from "@/components/brand-mark";
import { SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  markClassName?: string;
  showText?: boolean;
};

export function Logo({ className, markClassName, showText = true }: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <BrandMark className={markClassName} />
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="font-heading text-lg">{SITE_NAME}</span>
          <span className="mt-0.5 text-xs text-muted-foreground">
            Finanzas personales
          </span>
        </div>
      )}
    </div>
  );
}
