"use client";

import { useState } from "react";
import { HandCoinsIcon, ReceiptTextIcon } from "lucide-react";

import { DateCell } from "@/components/date-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  providerLabel,
  readableCounterparty,
} from "@/features/payment-alerts/lib/counterparty";
import { COLLAPSED_ALERT_COUNT } from "@/features/payment-alerts/lib/inbox-settings";
import { type PaymentAlert } from "@/features/payment-alerts/types/payment-alert-types";
import { formatCurrency, formatDate } from "@/lib/format";

const HINT_LABELS = {
  own_transfer: "¿Entre mis cuentas?",
  card_payment: "Pago de tarjeta",
} as const;

type PaymentAlertsTableProps = {
  alerts: PaymentAlert[];
  disabled: boolean;
  onRecord: (alert: PaymentAlert) => void;
  onRecordLoan: (alert: PaymentAlert) => void;
  onIgnore: (alert: PaymentAlert) => void;
};

export function PaymentAlertsTable({
  alerts,
  disabled,
  onRecord,
  onRecordLoan,
  onIgnore,
}: PaymentAlertsTableProps) {
  const [showsAll, setShowsAll] = useState(false);
  const visibleAlerts = showsAll
    ? alerts
    : alerts.slice(0, COLLAPSED_ALERT_COUNT);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Por confirmar ({alerts.length})
        </CardTitle>
        <CardDescription>
          Avisos de tus bancos. No cuentan en tus reportes hasta que los
          registres. Ignora los que ya anotaste.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descripción</TableHead>
                <TableHead className="hidden sm:table-cell">Fecha</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only sm:not-sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleAlerts.map((alert) => (
                <TableRow key={alert.id}>
                  <TableCell>
                    <div className="flex min-w-32 max-w-64 flex-col gap-0.5 whitespace-normal">
                      <span className="line-clamp-2 font-medium break-words">
                        {readableCounterparty(alert.counterparty)}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {providerLabel(alert.provider)}
                        <span className="sm:hidden">
                          · {formatDate(alert.occurredOn)} ·{" "}
                          {alert.occurredTime}
                        </span>
                        {alert.hint && (
                          <StatusBadge tone="info">
                            {HINT_LABELS[alert.hint]}
                          </StatusBadge>
                        )}
                        {!alert.hint && alert.previousRecord?.categoryName && (
                          <StatusBadge tone="muted">
                            {alert.previousRecord.categoryName}
                          </StatusBadge>
                        )}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <div className="flex flex-col gap-0.5">
                      <DateCell value={alert.occurredOn} />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {alert.occurredTime}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell
                    className={`text-right font-medium tabular-nums ${alert.direction === "in" ? "text-positive" : "text-foreground"}`}
                  >
                    {alert.direction === "in" ? "+" : "-"}
                    {formatCurrency(alert.amount, alert.currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActionsMenu
                      itemName={readableCounterparty(alert.counterparty)}
                      disabled={disabled}
                      additionalActions={[
                        {
                          icon: <ReceiptTextIcon />,
                          label: "Registrar movimiento",
                          onSelect: () => onRecord(alert),
                        },
                        {
                          icon: <HandCoinsIcon />,
                          label: "Registrar préstamo",
                          onSelect: () => onRecordLoan(alert),
                        },
                      ]}
                      deleteLabel="Ignorar"
                      onDelete={() => onIgnore(alert)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {alerts.length > COLLAPSED_ALERT_COUNT && (
          <div className="mt-3 flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
              aria-expanded={showsAll}
              onClick={() => setShowsAll(!showsAll)}
            >
              {showsAll ? "Ver menos" : `Ver todos (${alerts.length})`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
