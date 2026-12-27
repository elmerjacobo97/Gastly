import { custodyOrderIdSchema } from "@/features/custody/schemas/custody-schemas";
import { getCustodyOrderById } from "@/features/custody/server/queries";
import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";

export default async function CustodyDetailBreadcrumb({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = custodyOrderIdSchema.safeParse(id).success
    ? await getCustodyOrderById(id)
    : null;
  const label = order ? `${order.personName} · ${order.title}` : "Detalle";

  return (
    <HeaderBreadcrumb
      items={[{ label: "Encargos", href: "/custody" }, { label }]}
    />
  );
}
