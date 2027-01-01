import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CategoriesPanel } from "@/features/categories/components/categories-panel";
import { CreateCategoryDialog } from "@/features/categories/components/create-category-dialog";
import { SecuritySection } from "@/features/auth/components/security-section";
import { CategoriesSection } from "@/features/settings/components/categories-section";
import { getCategories } from "@/features/categories/server/queries";
import { PaymentAlertsCard } from "@/features/payment-alerts/components/payment-alerts-card";
import { getPaymentAlertConnection } from "@/features/payment-alerts/server/queries";
import {
  getPushEndpoints,
  getTelegramConnection,
} from "@/features/settings/server/queries";
import { SettingsPanel } from "@/features/settings/components/settings-panel";
import { encodeCalendarToken } from "@/lib/calendar-token";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const headersList = await headers();
  const host = headersList.get("host") ?? "";

  const calendarToken = encodeCalendarToken(user.id);
  const calendarUrl = host
    ? `webcal://${host}/api/calendar/${calendarToken}.ics`
    : "";
  const [
    categories,
    telegramConnection,
    pushEndpoints,
    paymentAlertConnection,
  ] = await Promise.all([
    getCategories(),
    getTelegramConnection(),
    getPushEndpoints(),
    getPaymentAlertConnection(),
  ]);

  return (
    <Suspense>
      <SettingsPanel
        userEmail={user.email ?? ""}
        userName={user.user_metadata?.full_name ?? ""}
        calendarUrl={calendarUrl}
        telegramConnection={telegramConnection}
        pushEndpoints={pushEndpoints}
        paymentAlertsCard={
          <PaymentAlertsCard
            connection={paymentAlertConnection}
            endpoint={`https://${host}/api/payment-alerts`}
          />
        }
        securitySection={<SecuritySection />}
        categoriesSection={
          <CategoriesSection
            categoriesPanel={
              <CategoriesPanel categories={categories} embedded />
            }
            createCategoryDialog={<CreateCategoryDialog />}
          />
        }
      />
    </Suspense>
  );
}
