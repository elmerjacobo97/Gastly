import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";
import { installmentPurchaseIdSchema } from "@/features/installments/schemas/installment-schemas";
import { getInstallmentPurchaseById } from "@/features/installments/server/queries";

export default async function InstallmentDetailBreadcrumb({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const purchase = installmentPurchaseIdSchema.safeParse(id).success
    ? await getInstallmentPurchaseById(id)
    : null;

  return (
    <HeaderBreadcrumb
      items={[
        { label: "Cuotas", href: "/installments" },
        { label: purchase?.description ?? "Detalle" },
      ]}
    />
  );
}
