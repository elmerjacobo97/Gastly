"use client";

import { type ReactNode } from "react";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/features/dashboard/components/theme-toggle";
import {
  UserMenu,
  type UserMenuProps,
} from "@/features/dashboard/components/user-menu";

type PageHeaderProps = UserMenuProps & {
  breadcrumb: ReactNode;
};

export function PageHeader({ breadcrumb, ...userMenuProps }: PageHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 backdrop-blur-sm transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex min-w-0 flex-1 items-center gap-2 px-3 md:px-4">
        <SidebarTrigger
          className="-ml-1"
          aria-label="Mostrar u ocultar el menú"
        />
        <Separator
          orientation="vertical"
          className="mr-1 hidden data-vertical:h-4 data-vertical:self-auto md:block"
        />
        {breadcrumb}
      </div>
      <div className="flex items-center gap-2 px-3 md:px-4">
        <ThemeToggle />
        <UserMenu {...userMenuProps} />
      </div>
    </header>
  );
}
