import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";
import { STATIC_ROUTE_TITLES } from "@/features/dashboard/lib/route-titles";

export default async function CatchAllBreadcrumb({
  params,
}: {
  params: Promise<{ catchAll: string[] }>;
}) {
  const { catchAll } = await params;
  const fullPath = `/${catchAll.join("/")}`;
  const exactTitle = STATIC_ROUTE_TITLES[fullPath];

  if (exactTitle) {
    return <HeaderBreadcrumb items={[{ label: exactTitle }]} />;
  }

  const sectionPath = `/${catchAll[0]}`;
  const sectionTitle = STATIC_ROUTE_TITLES[sectionPath];
  if (sectionTitle) {
    return (
      <HeaderBreadcrumb
        items={[
          { label: sectionTitle, href: sectionPath },
          { label: "Detalle" },
        ]}
      />
    );
  }

  return <HeaderBreadcrumb items={[]} />;
}
