import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";
import { eventIdSchema } from "@/features/events/schemas/event-schemas";
import { getEventDetail } from "@/features/events/server/queries";

export default async function EventDetailBreadcrumb({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const label = eventIdSchema.safeParse(id).success
    ? ((await getEventDetail(id))?.event.name ?? "Detalle")
    : "Detalle";

  return (
    <HeaderBreadcrumb
      items={[{ label: "Eventos", href: "/events" }, { label }]}
    />
  );
}
