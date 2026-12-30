"use client";

import { version } from "@/package.json";
import {
  ArrowLeftRightIcon,
  BarChart3Icon,
  CalendarClockIcon,
  CalendarRangeIcon,
  CreditCardIcon,
  GiftIcon,
  HandCoinsIcon,
  LayoutDashboardIcon,
  PackageIcon,
  TargetIcon,
  WalletCardsIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandMark } from "@/components/brand-mark";
import { EskalaSignature } from "@/components/eskala-signature";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { SITE_NAME } from "@/lib/seo";

const navigationItems = [
  {
    title: "Resumen",
    href: "/",
    icon: LayoutDashboardIcon,
    exact: true,
  },
  {
    title: "Transacciones",
    href: "/transactions",
    icon: ArrowLeftRightIcon,
    exact: false,
  },
  {
    title: "Eventos",
    href: "/events",
    icon: CalendarRangeIcon,
    exact: false,
  },
  {
    title: "Presupuestos",
    href: "/budgets",
    icon: WalletCardsIcon,
    exact: false,
  },
  {
    title: "Pagos recurrentes",
    href: "/recurring-payments",
    icon: CalendarClockIcon,
    exact: false,
  },
  {
    title: "Cuotas",
    href: "/installments",
    icon: CreditCardIcon,
    exact: false,
  },
  {
    title: "Préstamos",
    href: "/loans",
    icon: HandCoinsIcon,
    exact: false,
  },
  {
    title: "Encargos",
    href: "/custody",
    icon: PackageIcon,
    exact: false,
  },
  {
    title: "Metas de ahorro",
    href: "/savings",
    icon: TargetIcon,
    exact: false,
  },
  {
    title: "Lista de deseos",
    href: "/wishlist",
    icon: GiftIcon,
    exact: false,
  },
  {
    title: "Reportes",
    href: "/reports",
    icon: BarChart3Icon,
    exact: false,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip={SITE_NAME}
              render={<Link href="/" onClick={() => setOpenMobile(false)} />}
            >
              <div className="grid size-8 shrink-0 place-items-center">
                <BrandMark className="size-6" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-heading">{SITE_NAME}</span>
                <span className="truncate text-xs text-muted-foreground">
                  Finanzas personales
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navigationItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={isActive(item.href, item.exact)}
                    tooltip={item.title}
                    render={
                      <Link
                        href={item.href}
                        onClick={() => setOpenMobile(false)}
                      />
                    }
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="flex items-center justify-between gap-2 px-1 pb-1">
          <EskalaSignature />
          <p className="text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            v{version}
          </p>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
