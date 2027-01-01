import { MailIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GmailConnect } from "@/features/payment-alerts/components/gmail-connect";
import { type PaymentAlertConnection } from "@/features/payment-alerts/types/payment-alert-types";

type PaymentAlertsCardProps = {
  connection: PaymentAlertConnection | null;
  endpoint: string;
};

export function PaymentAlertsCard({
  connection,
  endpoint,
}: PaymentAlertsCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <MailIcon className="size-4" />
          </div>
          <div>
            <CardTitle>Correos de tus bancos</CardTitle>
            <CardDescription>
              Los avisos de BCP, Yape, Interbank y Prexpe llegan a Transacciones
              para que los confirmes.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <GmailConnect connection={connection} endpoint={endpoint} />
      </CardContent>
    </Card>
  );
}
