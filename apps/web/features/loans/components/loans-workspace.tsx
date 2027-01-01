"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditLoanDialog } from "@/features/loans/components/edit-loan-dialog";
import { LoanBalancesGrid } from "@/features/loans/components/loan-balances-grid";
import { LoanDialog } from "@/features/loans/components/loan-dialog";
import { buildAccountStatement } from "@/features/loans/lib/account-statement";
import {
  flattenLoanMovements,
  groupLoansByPerson,
  normalizePersonName,
} from "@/features/loans/lib/group-loans";
import { deleteLoanBalances } from "@/features/loans/server/actions";
import {
  type Loan,
  type LoanPersonGroup,
} from "@/features/loans/types/loan-types";
import { shareStatementPdf } from "@/lib/statement-pdf";
import { unwrapAction } from "@/lib/action-result";

type LoansWorkspaceProps = {
  loans: Loan[];
  ownerName: string;
};

export function LoansWorkspace({ loans, ownerName }: LoansWorkspaceProps) {
  const router = useRouter();
  const [isMutationPending, startTransition] = useTransition();
  const [addPersonName, setAddPersonName] = useState<string | null>(null);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<LoanPersonGroup | null>(null);

  const groups = groupLoansByPerson(loans);
  const editGroup = groups.find((group) => group.key === editKey) ?? null;

  async function shareStatement(group: LoanPersonGroup) {
    try {
      await shareStatementPdf(
        buildAccountStatement({
          group,
          movements: flattenLoanMovements(loans).filter(
            (movement) =>
              normalizePersonName(movement.personName) === group.key,
          ),
          ownerName,
        }),
      );
    } catch {
      toast.error("No se pudo generar el PDF");
    }
  }

  function handleDeleteGroup(group: LoanPersonGroup) {
    startTransition(async () => {
      try {
        unwrapAction(
          await deleteLoanBalances(group.balances.map((loan) => loan.id)),
        );
        toast.success("Persona eliminada");
        setDeleteGroup(null);
      } catch (error) {
        toast.error("No se pudo eliminar", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <>
      <LoanBalancesGrid
        groups={groups}
        onAdd={(group) => setAddPersonName(group.personName)}
        onDelete={setDeleteGroup}
        onEdit={(group) => setEditKey(group.key)}
        onShareStatement={shareStatement}
        onOpen={(group) =>
          router.push(`/loans/${encodeURIComponent(group.key)}`)
        }
      />

      {addPersonName !== null && (
        <LoanDialog
          defaultPersonName={addPersonName}
          loans={loans}
          onOpenChange={(open) => !open && setAddPersonName(null)}
          open
        />
      )}

      {editGroup && (
        <EditLoanDialog
          group={editGroup}
          open
          onOpenChange={(open) => !open && setEditKey(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteGroup)}
        onOpenChange={(open) => !open && setDeleteGroup(null)}
        description="Se eliminarán todos los préstamos y devoluciones de esta persona."
        pending={isMutationPending}
        onConfirm={() => deleteGroup && handleDeleteGroup(deleteGroup)}
      />
    </>
  );
}
