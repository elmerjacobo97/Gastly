import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { LoanPersonDetailPanel } from "@/features/loans/components/loan-person-detail-panel";
import {
  flattenLoanMovements,
  groupLoansByPerson,
  normalizePersonName,
} from "@/features/loans/lib/group-loans";
import { getLoans } from "@/features/loans/server/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Detalle de préstamos",
};

export default async function LoanPersonPage({
  params,
}: {
  params: Promise<{ person: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { person } = await params;
  const key = normalizePersonName(decodeURIComponent(person));
  const loans = await getLoans();
  const group = groupLoansByPerson(loans).find((item) => item.key === key);

  if (!group) notFound();

  const movements = flattenLoanMovements(loans).filter(
    (movement) => normalizePersonName(movement.personName) === group.key,
  );
  const ownerName =
    (user.user_metadata?.full_name as string | undefined) || user.email || "Yo";

  return (
    <LoanPersonDetailPanel
      group={group}
      movements={movements}
      allLoans={loans}
      ownerName={ownerName}
    />
  );
}
