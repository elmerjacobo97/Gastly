import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { signOut } from "@/features/auth/server/actions";
import { GlobalBudgetAlert } from "@/features/budgets/components/global-budget-alert";
import { getGlobalBudgetAlert } from "@/features/budgets/server/queries";
import { AppSidebar } from "@/features/dashboard/components/app-sidebar";
import { PageHeader } from "@/features/dashboard/components/page-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/server";
import { privateMetadata } from "@/lib/seo";

export const metadata: Metadata = privateMetadata;

type DashboardLayoutProps = {
  children: React.ReactNode;
  breadcrumb: React.ReactNode;
};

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
  const budgetAlert = await getGlobalBudgetAlert();

  return (
    // Next renders a detail page's notFound() inside this layout, so the shell
    // hides itself to keep the 404 full page.
    <SidebarProvider className="group/shell has-data-not-found:**:data-[slot=sidebar]:hidden">
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <div className="sticky top-0 z-30 shrink-0 group-has-data-not-found/shell:hidden">
          <PageHeader
            breadcrumb={breadcrumb}
            userEmail={user.email}
            userName={userName}
            signOutAction={signOut}
          />
          {budgetAlert && <GlobalBudgetAlert alert={budgetAlert} />}
        </div>
        <div className="isolate flex min-w-0 flex-1 flex-col">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
