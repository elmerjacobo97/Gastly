"use client";

import { ArrowLeftRightIcon, CheckCircle2Icon, Share2Icon } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CreateMovementDialog } from "@/features/custody/components/create-movement-dialog";
import { CustodyOrderMovementsCard } from "@/features/custody/components/custody-order-movements-card";
import { EditCustodyOrderDialog } from "@/features/custody/components/edit-custody-order-dialog";
import { EditMovementDialog } from "@/features/custody/components/edit-movement-dialog";
import { buildCustodyStatement } from "@/features/custody/lib/custody-statement";
import {
  deleteCustodyMovement,
  deleteCustodyOrder,
  updateCustodyOrderStatus,
} from "@/features/custody/server/actions";
import {
  type CustodyMovementRow,
  type CustodyOrder,
} from "@/features/custody/types/custody-types";
import { formatCurrency, formatDate } from "@/lib/format";
import { shareStatementPdf } from "@/lib/statement-pdf";
import { unwrapAction } from "@/lib/action-result";

type CustodyDetailPanelProps = {
  order: CustodyOrder;
};

function buildOrderCards(order: CustodyOrder): SummaryMetricCard[] {
  const target = order.targetAmount ?? 0;
  const progressAmount = Math.max(0, order.balanceHeld);
  const pct =
    target > 0
      ? Math.min(100, Math.round((progressAmount / target) * 100))
      : null;

  return [
    {
      title: "Depositado",
      value: formatCurrency(order.totalDeposited),
      description: `${order.movements.filter((m) => m.type === "deposit").length} depósitos`,
    },
    {
      title: "Devuelto",
      value: formatCurrency(order.totalDisbursed),
      description: `${order.movements.filter((m) => m.type === "disbursement").length} desembolsos`,
    },
    {
      title: "Saldo guardado",
      value: formatCurrency(order.balanceHeld),
      description:
        pct !== null
          ? `${pct}% del objetivo (${formatCurrency(target)})`
          : `${order.movements.length} movimientos en total`,
    },
  ];
}

function statusLabel(status: CustodyOrder["status"]): string {
  if (status === "completed") return "Completado";
  if (status === "cancelled") return "Cancelado";
  return "Activo";
}

export function CustodyDetailPanel({ order }: CustodyDetailPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [addMovementOpen, setAddMovementOpen] = useState(false);
  const [editOrderOpen, setEditOrderOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [deleteOrderOpen, setDeleteOrderOpen] = useState(false);
  const [editMovement, setEditMovement] = useState<CustodyMovementRow | null>(
    null,
  );
  const [deleteMovementId, setDeleteMovementId] = useState<string | null>(null);

  const isActive = order.status === "active";
  const subtitle = [
    order.title,
    order.expectedOn ? `Estimado: ${formatDate(order.expectedOn)}` : null,
    order.notes,
  ]
    .filter(Boolean)
    .join(" · ");

  function runAction(
    action: () => Promise<void>,
    successMessage: string,
    onDone?: () => void,
  ) {
    startTransition(async () => {
      try {
        await action();
        toast.success(successMessage);
        onDone?.();
      } catch (error) {
        toast.error("Ocurrió un error", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  async function handleSharePdf() {
    try {
      await shareStatementPdf(buildCustodyStatement(order));
    } catch {
      toast.error("No se pudo generar el PDF");
    }
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <DetailPageHeader
        backHref="/custody"
        backLabel="Volver a encargos"
        title={order.personName}
        badge={
          <StatusBadge tone={isActive ? "success" : "muted"}>
            {statusLabel(order.status)}
          </StatusBadge>
        }
        subtitle={subtitle}
        actions={
          <>
            {isActive && (
              <Button size="sm" onClick={() => setAddMovementOpen(true)}>
                <ArrowLeftRightIcon data-icon="inline-start" />
                Registrar movimiento
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={handleSharePdf}>
              <Share2Icon data-icon="inline-start" />
              Compartir PDF
            </Button>
            <RowActionsMenu
              itemName={order.personName}
              triggerVariant="outline"
              disabled={isPending}
              onEdit={() => setEditOrderOpen(true)}
              editLabel="Editar encargo"
              onDelete={() => setDeleteOrderOpen(true)}
              deleteLabel="Eliminar encargo"
              additionalActions={
                isActive
                  ? [
                      {
                        icon: <CheckCircle2Icon />,
                        label: "Marcar completado",
                        onSelect: () => setCompleteOpen(true),
                      },
                    ]
                  : undefined
              }
            />
          </>
        }
      />

      <SummaryMetricCards
        ariaLabel="Resumen del encargo"
        cards={buildOrderCards(order)}
        columns={3}
      />

      <CustodyOrderMovementsCard
        order={order}
        onEdit={setEditMovement}
        onDelete={setDeleteMovementId}
      />

      {addMovementOpen && (
        <CreateMovementDialog
          order={order}
          type="deposit"
          open
          onOpenChange={(open) => !open && setAddMovementOpen(false)}
        />
      )}

      {editOrderOpen && (
        <EditCustodyOrderDialog
          order={order}
          open
          onOpenChange={(open) => !open && setEditOrderOpen(false)}
        />
      )}

      {editMovement && (
        <EditMovementDialog
          movement={editMovement}
          order={order}
          open
          onOpenChange={(open) => !open && setEditMovement(null)}
        />
      )}

      <ConfirmDialog
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        title="¿Marcar encargo como completado?"
        description="El encargo pasará a cerrados. Sus movimientos seguirán visibles en el historial."
        confirmLabel="Marcar completado"
        pending={isPending}
        onConfirm={() =>
          runAction(
            async () =>
              unwrapAction(
                await updateCustodyOrderStatus(order.id, "completed"),
              ),
            "Encargo marcado como completado",
            () => setCompleteOpen(false),
          )
        }
      />

      <ConfirmDialog
        open={deleteOrderOpen}
        onOpenChange={setDeleteOrderOpen}
        description="Se eliminará este encargo junto con todos sus depósitos y desembolsos."
        pending={isPending}
        onConfirm={() =>
          runAction(
            async () => unwrapAction(await deleteCustodyOrder(order.id)),
            "Encargo eliminado",
            () => router.push("/custody"),
          )
        }
      />

      <ConfirmDialog
        open={Boolean(deleteMovementId)}
        onOpenChange={(open) => !open && setDeleteMovementId(null)}
        description="Se eliminará este movimiento y el saldo del encargo se recalculará."
        pending={isPending}
        onConfirm={() =>
          deleteMovementId &&
          runAction(
            async () =>
              unwrapAction(await deleteCustodyMovement(deleteMovementId)),
            "Movimiento eliminado",
            () => setDeleteMovementId(null),
          )
        }
      />
    </main>
  );
}
