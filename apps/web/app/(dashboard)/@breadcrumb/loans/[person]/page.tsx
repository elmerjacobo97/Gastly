import { HeaderBreadcrumb } from "@/features/dashboard/components/header-breadcrumb";
import {
  groupLoansByPerson,
  normalizePersonName,
} from "@/features/loans/lib/group-loans";
import { getLoans } from "@/features/loans/server/queries";

export default async function LoanPersonBreadcrumb({
  params,
}: {
  params: Promise<{ person: string }>;
}) {
  const { person } = await params;
  const decoded = decodeURIComponent(person);
  const key = normalizePersonName(decoded);
  const loans = await getLoans();
  const group = groupLoansByPerson(loans).find((item) => item.key === key);

  return (
    <HeaderBreadcrumb
      items={[
        { label: "Préstamos", href: "/loans" },
        { label: group?.personName ?? decoded },
      ]}
    />
  );
}
