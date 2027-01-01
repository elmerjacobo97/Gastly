import { Suspense } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import type { Metadata } from "next";

import { signOut } from "@/features/auth/server/actions";
import { GlobalBudgetAlert } from "@/features/budgets/components/global-budget-alert";
import { getGlobalBudgetAlert } from "@/features/budgets/server/queries";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { SidebarProvider } from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/server";
import { privateMetadata } from "@/lib/seo";

export const metadata: Metadata = privateMetadata;

type DashboardLayoutProps = {
  children: React.ReactNode;
  breadcrumb: React.ReactNode;
};

const CONTENT_ID = "contenido";

/** The alert is an extra: it never delays or breaks the page. */
async function BudgetAlertSlot() {
  const alert = await getGlobalBudgetAlert().catch((error: unknown) => {
    unstable_rethrow(error);
    console.error("Global budget alert failed:", error);
    return null;
  });
  return alert && <GlobalBudgetAlert alert={alert} />;
}

export default async function DashboardLayout({
  children,
  breadcrumb,
}: DashboardLayoutProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const userName = user.user_metadata?.full_name as string | undefined;

  return (
    // Next renders a detail page's notFound() inside this layout, so the shell
    // hides itself to keep the 404 full page.
    <SidebarProvider className="group/shell has-data-not-found:**:data-[slot=sidebar]:hidden">
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <AppSidebar />
      {/* Not SidebarInset: it is a <main>, and every page already has its own. */}
      <div className="relative flex w-full min-w-0 flex-1 flex-col bg-background">
        <div className="sticky top-0 z-30 shrink-0 group-has-data-not-found/shell:hidden">
          <PageHeader
            breadcrumb={breadcrumb}
            userEmail={user.email}
            userName={userName}
            signOutAction={signOut}
          />
          <Suspense fallback={null}>
            <BudgetAlertSlot />
          </Suspense>
        </div>
        <div
          id={CONTENT_ID}
          tabIndex={-1}
          className="isolate flex min-w-0 flex-1 flex-col outline-none"
        >
          {children}
        </div>
      </div>
    </SidebarProvider>
  );
}
