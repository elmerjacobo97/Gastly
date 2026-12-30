import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";
import { STATIC_ROUTE_TITLES } from "@/features/dashboard/lib/route-titles";

export default function TransactionsBreadcrumb() {
  return (
    <HeaderBreadcrumb
      items={[{ label: STATIC_ROUTE_TITLES["/transactions"] }]}
    />
  );
}
