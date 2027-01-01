"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { CreateTransactionDialog } from "@/components/create-transaction-dialog";
import { LoanDialog } from "@/features/loans/components/loan-dialog";
import { type Loan } from "@/features/loans/types/loan-types";
import { PaymentAlertsTable } from "@/features/payment-alerts/components/payment-alerts-table";
import { readableCounterparty } from "@/features/payment-alerts/lib/counterparty";
import { resolvePaymentAlert } from "@/features/payment-alerts/server/actions";
import {
  type PaymentAlert,
  type PaymentAlertStatus,
} from "@/features/payment-alerts/types/payment-alert-types";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";

type PaymentAlertsInboxProps = {
  alerts: PaymentAlert[];
  categories: Category[];
  events: EventRef[];
  loans: Loan[];
};

type OpenDialog = { kind: "transaction" | "loan"; alert: PaymentAlert };

/** Lives in the route because it joins payment alerts, transactions and loans. */
export function PaymentAlertsInbox({
  alerts,
  categories,
  events,
  loans,
}: PaymentAlertsInboxProps) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [isPending, startTransition] = useTransition();

  function dismiss(alert: PaymentAlert, status: PaymentAlertStatus) {
    startTransition(async () => {
      try {
        await resolvePaymentAlert({ id: alert.id, status });
        toast.success(
          status === "own_transfer"
            ? "Marcado como entre tus cuentas"
            : "Aviso ignorado",
          {
            action: { label: "Deshacer", onClick: () => restore(alert) },
          },
        );
      } catch (error) {
        showError("No se pudo actualizar el aviso", error);
      }
    });
  }

  function restore(alert: PaymentAlert) {
    startTransition(async () => {
      try {
        await resolvePaymentAlert({ id: alert.id, status: "pending" });
      } catch (error) {
        showError("No se pudo recuperar el aviso", error);
      }
    });
  }

  function markRecorded(alert: PaymentAlert, transactionId?: string) {
    setDialog(null);
    startTransition(async () => {
      try {
        await resolvePaymentAlert({
          id: alert.id,
          status: "recorded",
          transactionId,
        });
      } catch {
        toast.error("Se registró, pero el aviso sigue en la lista", {
          description: "Ignóralo para no registrarlo dos veces.",
        });
      }
    });
  }

  function handleOpenChange(open: boolean) {
    if (!open) setDialog(null);
  }

  return (
    <>
      <PaymentAlertsTable
        alerts={alerts}
        disabled={isPending}
        onRecord={(alert) => setDialog({ kind: "transaction", alert })}
        onRecordLoan={(alert) => setDialog({ kind: "loan", alert })}
        onOwnTransfer={(alert) => dismiss(alert, "own_transfer")}
        onIgnore={(alert) => dismiss(alert, "ignored")}
      />
      {dialog?.kind === "transaction" && (
        <CreateTransactionDialog
          open
          onOpenChange={handleOpenChange}
          categories={categories}
          events={events}
          initialValues={transactionValues(dialog.alert)}
          onSuccess={(transactionId) =>
            markRecorded(dialog.alert, transactionId)
          }
        />
      )}
      {dialog?.kind === "loan" && (
        <LoanDialog
          open
          onOpenChange={handleOpenChange}
          loans={loans}
          initialValues={{
            direction: dialog.alert.direction === "out" ? "lent" : "borrowed",
            personName: readableCounterparty(dialog.alert.counterparty),
            amount: dialog.alert.amount,
            currency: dialog.alert.currency,
            loanedOn: dialog.alert.occurredOn,
          }}
          onSuccess={() => markRecorded(dialog.alert)}
        />
      )}
    </>
  );
}

function showError(title: string, error: unknown) {
  toast.error(title, {
    description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
  });
}

function transactionValues(alert: PaymentAlert) {
  return {
    type:
      alert.previousRecord?.type ??
      (alert.direction === "in" ? ("income" as const) : ("expense" as const)),
    amount: alert.amount,
    currency: alert.currency,
    description:
      alert.previousRecord?.description ??
      readableCounterparty(alert.counterparty),
    categoryName: alert.previousRecord?.categoryName ?? "",
    occurredOn: alert.occurredOn,
  };
}
