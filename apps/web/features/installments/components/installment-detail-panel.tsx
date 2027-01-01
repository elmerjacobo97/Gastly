"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { DateCell } from "@/components/date-cell";
import { DetailPageHeader } from "@/components/detail-page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  SummaryMetricCards,
  type SummaryMetricCard,
} from "@/components/summary-metric-cards";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedControl } from "@/components/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditInstallmentDialog } from "@/features/installments/components/edit-installment-dialog";
import { PaySingleInstallmentDialog } from "@/features/installments/components/pay-single-installment-dialog";
import { deleteInstallmentPurchase } from "@/features/installments/server/actions";
import { type Category } from "@/lib/category-types";
import { dueTone } from "@/lib/due-tone";
import { formatCurrency } from "@/lib/format";
import {
  type InstallmentPayment,
  type InstallmentPurchase,
} from "@/lib/installment-types";
import { unwrapAction } from "@/lib/action-result";

type ScheduleFilter = "all" | "pending" | "paid";

const FILTER_OPTIONS: { value: ScheduleFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "paid", label: "Pagadas" },
];

const BASE_SCHEDULE_COLUMNS = [
  { label: "Cuota", right: false },
  { label: "Vencimiento", right: false },
  { label: "Estado", right: false },
  { label: "Monto", right: true },
] as const;

type InstallmentDetailPanelProps = {
  purchase: InstallmentPurchase;
  categories: Category[];
};

function buildPurchaseCards(
  purchase: InstallmentPurchase,
): SummaryMetricCard[] {
  const pct =
    purchase.totalInstallments > 0
      ? Math.round((purchase.paidCount / purchase.totalInstallments) * 100)
      : 0;

  return [
    {
      title: "Pagado",
      value: formatCurrency(purchase.totalPaid),
      description: `${purchase.paidCount} de ${purchase.totalInstallments} cuotas pagadas`,
    },
    {
      title: "Pendiente",
      value: formatCurrency(purchase.totalPending),
      description:
        purchase.pendingCount > 0
          ? `${purchase.pendingCount} cuota${purchase.pendingCount !== 1 ? "s" : ""} restante${purchase.pendingCount !== 1 ? "s" : ""}`
          : "Compra saldada",
    },
    {
      title: "Cuota mensual",
      value: formatCurrency(purchase.installmentAmount),
      description:
        purchase.interestAmount > 0
          ? `${pct}% completado · Incluye ${formatCurrency(purchase.interestAmount)} de interés`
          : `${pct}% completado`,
    },
  ];
}

export function InstallmentDetailPanel({
  purchase,
  categories,
}: InstallmentDetailPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<ScheduleFilter>("all");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [payingPayment, setPayingPayment] = useState<InstallmentPayment | null>(
    null,
  );

  const isCompleted = purchase.pendingCount === 0;
  const subtitle = [
    purchase.category?.name,
    `${purchase.totalInstallments} cuotas de ${formatCurrency(purchase.installmentAmount)}`,
    purchase.notes,
  ]
    .filter(Boolean)
    .join(" · ");

  const visiblePayments = useMemo(
    () =>
      purchase.payments.filter((payment) => {
        const isPaid = Boolean(payment.transactionId || payment.paidExternally);
        if (filter === "paid") return isPaid;
        if (filter === "pending") return !isPaid;
        return true;
      }),
    [filter, purchase.payments],
  );

  const hasPendingVisible = visiblePayments.some(
    (payment) => !payment.transactionId && !payment.paidExternally,
  );

  function handleDelete() {
    startTransition(async () => {
      try {
        unwrapAction(await deleteInstallmentPurchase(purchase.id));
        toast.success("Compra eliminada");
        router.push("/installments");
      } catch (error) {
        toast.error("No se pudo eliminar la compra", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <DetailPageHeader
        backHref="/installments"
        backLabel="Volver a cuotas"
        title={purchase.description}
        badge={
          <StatusBadge tone={isCompleted ? "success" : "warning"}>
            {isCompleted ? "Saldada" : "En curso"}
          </StatusBadge>
        }
        subtitle={subtitle}
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditOpen(true)}
              disabled={isPending || isCompleted}
              title={
                isCompleted
                  ? "Esta compra ya está completamente saldada"
                  : undefined
              }
            >
              <PencilIcon data-icon="inline-start" />
              Editar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              disabled={isPending}
              className="text-destructive hover:text-destructive"
            >
              <Trash2Icon data-icon="inline-start" />
              Eliminar
            </Button>
          </>
        }
      />

      <SummaryMetricCards
        ariaLabel="Resumen de la compra en cuotas"
        cards={buildPurchaseCards(purchase)}
        columns={3}
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Cronograma de cuotas</CardTitle>
            <CardDescription>
              {visiblePayments.length} de {purchase.totalInstallments} cuotas
            </CardDescription>
          </div>
          <SegmentedControl
            label="Filtrar cuotas"
            value={filter}
            onChange={setFilter}
            options={FILTER_OPTIONS}
          />
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {BASE_SCHEDULE_COLUMNS.map((col) => (
                    <TableHead
                      key={col.label}
                      className={col.right ? "text-right" : undefined}
                    >
                      {col.label}
                    </TableHead>
                  ))}
                  {hasPendingVisible && (
                    <TableHead className="text-right">Acciones</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiblePayments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={hasPendingVisible ? 5 : 4}
                      className="h-24 text-center text-sm text-muted-foreground"
                    >
                      Sin cuotas en este filtro.
                    </TableCell>
                  </TableRow>
                ) : (
                  visiblePayments.map((payment) => {
                    const isPaid = Boolean(
                      payment.transactionId || payment.paidExternally,
                    );
                    return (
                      <TableRow key={payment.id}>
                        <TableCell className="font-medium tabular-nums">
                          Cuota {payment.paymentNumber}/
                          {purchase.totalInstallments}
                        </TableCell>
                        <TableCell>
                          <DateCell
                            value={payment.dueOn}
                            tone={isPaid ? "done" : dueTone(payment.dueOn)}
                          />
                        </TableCell>
                        <TableCell>
                          {payment.transactionId ? (
                            <StatusBadge tone="success">Pagada</StatusBadge>
                          ) : payment.paidExternally ? (
                            <StatusBadge tone="muted">
                              Pagada externamente
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="warning">Pendiente</StatusBadge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatCurrency(payment.amount)}
                        </TableCell>
                        {hasPendingVisible && (
                          <TableCell className="text-right">
                            {!isPaid && (
                              <Button
                                size="sm"
                                aria-label={`Pagar cuota ${payment.paymentNumber}`}
                                onClick={() => setPayingPayment(payment)}
                              >
                                Pagar
                              </Button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {editOpen && (
        <EditInstallmentDialog
          purchase={purchase}
          categories={categories}
          open
          onOpenChange={(open) => !open && setEditOpen(false)}
        />
      )}

      {payingPayment && (
        <PaySingleInstallmentDialog
          payment={payingPayment}
          purchase={purchase}
          open
          onOpenChange={(open) => !open && setPayingPayment(null)}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        description="Se eliminará esta compra y sus cuotas pendientes. Las cuotas ya pagadas se mantendrán como gastos."
        pending={isPending}
        onConfirm={handleDelete}
      />
    </main>
  );
}
