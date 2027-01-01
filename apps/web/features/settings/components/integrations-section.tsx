import { BellIcon, CalendarDaysIcon, SendIcon } from "lucide-react";
import { type ReactNode } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { CalendarConnect } from "./calendar-connect";
import { PushConnect } from "./push-connect";
import { TelegramConnect, type TelegramConnection } from "./telegram-connect";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type IntegrationsSectionProps = {
  calendarUrl: string;
  telegramConnection: TelegramConnection | null;
  pushEndpoints: string[];
  paymentAlertsCard?: ReactNode;
};

export function IntegrationsSection({
  calendarUrl,
  telegramConnection,
  pushEndpoints,
  paymentAlertsCard,
}: IntegrationsSectionProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold">Integraciones</h2>
        <p className="text-sm text-muted-foreground">
          Conecta Eskala Cash con otras aplicaciones.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        {VAPID_PUBLIC_KEY && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <BellIcon className="size-4" />
                </div>
                <div>
                  <CardTitle>Notificaciones</CardTitle>
                  <CardDescription>
                    Pagos recurrentes y cuotas: 3 días antes, el mismo día y un
                    día después si siguen pendientes. Préstamos: el día de la
                    devolución.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <PushConnect
                publicKey={VAPID_PUBLIC_KEY}
                registeredEndpoints={pushEndpoints}
              />
            </CardContent>
          </Card>
        )}

        {paymentAlertsCard}

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <SendIcon className="size-4" />
              </div>
              <div>
                <CardTitle>Telegram</CardTitle>
                <CardDescription>
                  Registra gastos e ingresos y consulta tu saldo directamente
                  desde Telegram.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <TelegramConnect connection={telegramConnection} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-500">
                <CalendarDaysIcon className="size-4" />
              </div>
              <div>
                <CardTitle>Calendario</CardTitle>
                <CardDescription>
                  Suscripción webcal con pagos recurrentes, cuotas y metas de
                  ahorro.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <CalendarConnect url={calendarUrl} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
