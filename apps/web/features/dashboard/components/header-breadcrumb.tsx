import Link from "next/link";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type BreadcrumbCrumb = {
  label: string;
  href?: string;
};

type HeaderBreadcrumbProps = {
  items: BreadcrumbCrumb[];
};

export function HeaderBreadcrumb({ items }: HeaderBreadcrumbProps) {
  const crumbs: (BreadcrumbCrumb & { hideOnMobile?: boolean })[] = [
    { label: "Cash", href: "/", hideOnMobile: true },
    ...items,
  ];

  return (
    <Breadcrumb aria-label="Ruta de navegación" className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.href ?? "page"}:${crumb.label}`}>
              {index > 0 && (
                <BreadcrumbSeparator
                  className={
                    crumbs[index - 1]?.hideOnMobile
                      ? "hidden md:list-item"
                      : undefined
                  }
                />
              )}
              <BreadcrumbItem
                className={
                  crumb.hideOnMobile
                    ? "hidden md:inline-flex"
                    : isLast
                      ? "min-w-0"
                      : "shrink-0"
                }
              >
                {isLast || !crumb.href ? (
                  <BreadcrumbPage className="truncate font-medium">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link href={crumb.href} />}>
                    {crumb.label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
