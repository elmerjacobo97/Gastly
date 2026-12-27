"use client";

import {
  ArrowLeftRightIcon,
  HandCoinsIcon,
  PlusIcon,
  Share2Icon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { DetailPageHeader } from "@/components/detail-page-header";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import {
  SummaryMetricCards,
  type SummaryMetricCard,
} from "@/components/summary-metric-cards";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditLoanDialog } from "@/features/loans/components/edit-loan-dialog";
import { EditLoanEventDialog } from "@/features/loans/components/edit-loan-event-dialog";
import { LoanDialog } from "@/features/loans/components/loan-dialog";
import { LoanPersonMovementsCard } from "@/features/loans/components/loan-person-movements-card";
import { RecordPaymentDialog } from "@/features/loans/components/record-payment-dialog";
import { SettleLoanDialog } from "@/features/loans/components/settle-loan-dialog";
import { buildAccountStatement } from "@/features/loans/lib/account-statement";
import { netLabel, paidPercent } from "@/features/loans/lib/group-loans";
import {
  compensateLoans,
  deleteLoanBalances,
  deleteLoanDisbursement,
  deleteLoanPayment,
} from "@/features/loans/server/actions";
import {
  type Loan,
  type LoanMovementRow,
  type LoanPersonGroup,
} from "@/features/loans/types/loan-types";
import { formatCurrency } from "@/lib/format";
import { shareStatementPdf } from "@/lib/statement-pdf";

type LoanOffset = {
  lent: Loan;
  borrowed: Loan;
  amount: number;
};

type LoanPersonDetailPanelProps = {
  group: LoanPersonGroup;
  movements: LoanMovementRow[];
  allLoans: Loan[];
  ownerName: string;
};

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function getOffsets(group: LoanPersonGroup): LoanOffset[] {
  return group.totals.flatMap((total) => {
    const open = (direction: Loan["direction"]) =>
      group.balances.find(
        (loan) =>
          !loan.isSettled &&
          loan.direction === direction &&
          loan.currency === total.currency,
      );
    const lent = open("lent");
    const borrowed = open("borrowed");
    if (!lent || !borrowed) return [];
    return [{ lent, borrowed, amount: Math.min(total.lent, total.borrowed) }];
  });
}

function getSettleActions(group: LoanPersonGroup) {
  const openBalances = group.balances.filter((loan) => !loan.isSettled);
  return [
    {
      label: "Cobrar todo",
      balances: openBalances.filter((loan) => loan.direction === "lent"),
    },
    {
      label: "Pagar todo",
      balances: openBalances.filter((loan) => loan.direction === "borrowed"),
    },
  ].filter((action) => action.balances.length > 0);
}

function buildPersonCards(
  group: LoanPersonGroup,
  movements: LoanMovementRow[],
): SummaryMetricCard[] {
  const pendingCount = movements.filter(
    (m) => m.kind === "disbursement" && m.pendingAmount > 0,
  ).length;
  const historyCount = movements.length - pendingCount;

  if (group.totals.length === 0) {
    return [
      {
        title: "Estado",
        value: "Saldado",
        description: "No hay saldos pendientes con esta persona",
      },
      {
        title: "Movimientos",
        value: String(movements.length),
        description: "Préstamos, ventas y devoluciones registradas",
      },
    ];
  }

  if (group.totals.length === 1) {
    const [total] = group.totals;
    const pct = paidPercent(group, total.currency);
    return [
      {
        title: `Saldo neto (${total.currency})`,
        value: netLabel(total),
        description: `${pct}% pagado`,
        negative: total.net < 0,
      },
      {
        title: "Desglose activo",
        value: formatCurrency(total.lent, total.currency),
        description: `Prestado · Debes ${formatCurrency(total.borrowed, total.currency)}`,
      },
      {
        title: "Movimientos",
        value: String(movements.length),
        description: `${pendingCount} pendiente${pendingCount !== 1 ? "s" : ""} · ${historyCount} en historial`,
      },
    ];
  }

  const currencyCards: SummaryMetricCard[] = group.totals.map((total) => {
    const pct = paidPercent(group, total.currency);
    return {
      title: `Saldo neto (${total.currency})`,
      value: netLabel(total),
      description: `${pct}% pagado · Prestado ${formatCurrency(total.lent, total.currency)}`,
      negative: total.net < 0,
    };
  });

  return [
    ...currencyCards,
    {
      title: "Movimientos",
      value: String(movements.length),
      description: `${pendingCount} pendiente${pendingCount !== 1 ? "s" : ""} · ${historyCount} en historial`,
    },
  ];
}

export function LoanPersonDetailPanel({
  group,
  movements,
  allLoans,
  ownerName,
}: LoanPersonDetailPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [editPersonOpen, setEditPersonOpen] = useState(false);
  const [deletePersonOpen, setDeletePersonOpen] = useState(false);
  const [offset, setOffset] = useState<LoanOffset | null>(null);
  const [settleBalances, setSettleBalances] = useState<Loan[] | null>(null);
  const [paymentMovement, setPaymentMovement] =
    useState<LoanMovementRow | null>(null);
  const [editMovement, setEditMovement] = useState<LoanMovementRow | null>(
    null,
  );
  const [deleteMovement, setDeleteMovement] = useState<LoanMovementRow | null>(
    null,
  );

  const offsets = getOffsets(group);
  const settleActions = getSettleActions(group);
  const cards = buildPersonCards(group, movements);
  const hasSecondaryButtons = settleActions.length > 0 || offsets.length > 0;

  function runMutation(
    action: () => Promise<void>,
    success: string,
    failure: string,
    onDone: () => void,
  ) {
    startTransition(async () => {
      try {
        await action();
        toast.success(success);
        onDone();
      } catch (error) {
        toast.error(failure, {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  async function handleShareStatement() {
    try {
      await shareStatementPdf(
        buildAccountStatement({ group, movements, ownerName }),
      );
    } catch {
      toast.error("No se pudo generar el PDF");
    }
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <DetailPageHeader
        backHref="/loans"
        backLabel="Volver a préstamos"
        leading={
          <Avatar className="mt-0.5 size-10 shrink-0">
            <AvatarFallback>{initialsOf(group.personName)}</AvatarFallback>
          </Avatar>
        }
        title={group.personName}
        badge={
          group.isSettled ? (
            <StatusBadge tone="muted">Saldado</StatusBadge>
          ) : undefined
        }
        subtitle={
          group.totals.length === 0
            ? "Sin saldos pendientes"
            : group.totals.map(netLabel).join(" · ")
        }
        actions={
          <>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              Registrar préstamo
            </Button>
            {settleActions.map((action) => (
              <Button
                key={action.label}
                size="sm"
                variant="outline"
                onClick={() => setSettleBalances(action.balances)}
              >
                <HandCoinsIcon data-icon="inline-start" />
                {action.label}
              </Button>
            ))}
            {offsets.map((item) => (
              <Button
                key={item.lent.currency}
                size="sm"
                variant="outline"
                onClick={() => setOffset(item)}
              >
                <ArrowLeftRightIcon data-icon="inline-start" />
                Compensar {formatCurrency(item.amount, item.lent.currency)}
              </Button>
            ))}
            {!hasSecondaryButtons && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleShareStatement}
              >
                <Share2Icon data-icon="inline-start" />
                Compartir PDF
              </Button>
            )}
            <RowActionsMenu
              triggerVariant="outline"
              disabled={isPending}
              onEdit={() => setEditPersonOpen(true)}
              editLabel="Editar persona"
              onDelete={() => setDeletePersonOpen(true)}
              deleteLabel="Eliminar persona"
              additionalActions={
                hasSecondaryButtons
                  ? [
                      {
                        icon: <Share2Icon />,
                        label: "Compartir PDF",
                        onSelect: handleShareStatement,
                      },
                    ]
                  : undefined
              }
            />
          </>
        }
      />

      <SummaryMetricCards
        ariaLabel="Resumen de saldos"
        cards={cards}
        columns={cards.length === 2 ? 2 : cards.length >= 4 ? 4 : 3}
      />

      <LoanPersonMovementsCard
        movements={movements}
        onDelete={setDeleteMovement}
        onEdit={setEditMovement}
        onPay={setPaymentMovement}
      />

      {addOpen && (
        <LoanDialog
          defaultPersonName={group.personName}
          loans={allLoans}
          onOpenChange={(open) => !open && setAddOpen(false)}
          open
        />
      )}

      {editPersonOpen && (
        <EditLoanDialog
          group={group}
          open
          onOpenChange={(open) => !open && setEditPersonOpen(false)}
        />
      )}

      {paymentMovement && (
        <RecordPaymentDialog
          movement={paymentMovement}
          onOpenChange={(open) => !open && setPaymentMovement(null)}
          open
        />
      )}

      {settleBalances && (
        <SettleLoanDialog
          balances={settleBalances}
          onOpenChange={(open) => !open && setSettleBalances(null)}
          open
        />
      )}

      {editMovement && (
        <EditLoanEventDialog
          entry={editMovement}
          onOpenChange={(open) => !open && setEditMovement(null)}
          open
        />
      )}

      <ConfirmDialog
        open={deletePersonOpen}
        onOpenChange={setDeletePersonOpen}
        description="Se eliminarán todos los préstamos y devoluciones de esta persona."
        pending={isPending}
        onConfirm={() =>
          runMutation(
            () => deleteLoanBalances(group.balances.map((loan) => loan.id)),
            "Persona eliminada",
            "No se pudo eliminar",
            () => router.push("/loans"),
          )
        }
      />

      <ConfirmDialog
        open={Boolean(offset)}
        onOpenChange={(open) => !open && setOffset(null)}
        title="¿Compensar saldos?"
        description={
          offset
            ? `Se registrará una devolución de ${formatCurrency(offset.amount, offset.lent.currency)} en ambos lados y se saldará la deuda menor.`
            : ""
        }
        confirmLabel="Compensar"
        pending={isPending}
        onConfirm={() =>
          offset &&
          runMutation(
            () => compensateLoans(offset.lent.id, offset.borrowed.id),
            "Saldos compensados",
            "No se pudo compensar",
            () => setOffset(null),
          )
        }
      />

      <ConfirmDialog
        open={Boolean(deleteMovement)}
        onOpenChange={(open) => !open && setDeleteMovement(null)}
        description={
          deleteMovement?.kind === "payment"
            ? "Se eliminará este abono y el saldo pendiente se recalculará."
            : "Se eliminará este préstamo del movimiento y el saldo se recalculará."
        }
        pending={isPending}
        onConfirm={() =>
          deleteMovement &&
          runMutation(
            () =>
              deleteMovement.kind === "payment"
                ? deleteLoanPayment(deleteMovement.id)
                : deleteLoanDisbursement(deleteMovement.id),
            deleteMovement.kind === "payment"
              ? "Abono eliminado"
              : "Movimiento eliminado",
            "No se pudo eliminar el movimiento",
            () => setDeleteMovement(null),
          )
        }
      />
    </main>
  );
}
