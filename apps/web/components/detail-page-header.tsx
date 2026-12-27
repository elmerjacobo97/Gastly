import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";

import { Button } from "@/components/ui/button";

type DetailPageHeaderProps = {
  backHref: string;
  backLabel: string;
  leading?: ReactNode;
  title: string;
  badge?: ReactNode;
  subtitle?: string | null;
  actions?: ReactNode;
};

export function DetailPageHeader({
  backHref,
  backLabel,
  leading,
  title,
  badge,
  subtitle,
  actions,
}: DetailPageHeaderProps) {
  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="ghost"
        size="sm"
        render={<Link href={backHref} />}
        nativeButton={false}
        className="-ml-2 w-fit text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon data-icon="inline-start" />
        {backLabel}
      </Button>

      <section className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {leading}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="max-w-2xl text-sm text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </section>
    </div>
  );
}
