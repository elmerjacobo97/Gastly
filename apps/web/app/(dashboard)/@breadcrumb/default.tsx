import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";

// No catch-all here: it would match unknown URLs and wrap the 404 in the dashboard.
export default function BreadcrumbDefault() {
  return <HeaderBreadcrumb items={[]} />;
}
