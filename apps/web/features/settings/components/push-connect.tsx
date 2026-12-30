"use client";

import { BellIcon, BellOffIcon, Loader2Icon, SendIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  getPushStatus,
  subscribeBrowser,
  unsubscribeBrowser,
  type PushStatus,
} from "@/features/settings/lib/push-client";
import { type PushSubscriptionValues } from "@/features/settings/schemas/push-schemas";
import {
  deletePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "@/features/settings/server/actions";

type PushConnectProps = {
  publicKey: string;
  registeredEndpoints: string[];
};

const STATUS_MESSAGES: Record<PushStatus, string> = {
  loading: "Revisando este dispositivo…",
  "needs-install":
    "En iPhone, abre Eskala Cash en Safari, toca Compartir → Agregar a inicio y ábrela desde su ícono. Luego vuelve aquí para activarlas.",
  unsupported: "Este navegador no permite recibir notificaciones.",
  blocked:
    "Bloqueaste las notificaciones. Actívalas para Eskala Cash en los ajustes de tu dispositivo.",
  off: "Las notificaciones están desactivadas en este dispositivo.",
  on: "Las notificaciones están activas en este dispositivo.",
};

export function PushConnect({
  publicKey,
  registeredEndpoints,
}: PushConnectProps) {
  const [status, setStatus] = useState<PushStatus>("loading");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let isCurrent = true;
    getPushStatus(registeredEndpoints)
      .catch((): PushStatus => "unsupported")
      .then((nextStatus) => {
        if (isCurrent) setStatus(nextStatus);
      });
    return () => {
      isCurrent = false;
    };
  }, [registeredEndpoints]);

  function run(action: () => Promise<void>, failure: string) {
    startTransition(async () => {
      try {
        await action();
      } catch (error) {
        toast.error(failure, {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  function handleEnable() {
    run(async () => {
      const subscription = await subscribeBrowser(publicKey);
      if (!subscription) {
        setStatus(Notification.permission === "denied" ? "blocked" : "off");
        return;
      }
      const result = await savePushSubscription(
        subscription.toJSON() as PushSubscriptionValues,
      );
      if (result) {
        await subscription.unsubscribe();
        throw new Error(result.error);
      }
      setStatus("on");
      toast.success("Notificaciones activadas");
    }, "No se pudieron activar");
  }

  function handleDisable() {
    run(async () => {
      const endpoint = await unsubscribeBrowser();
      setStatus("off");
      const result = endpoint ? await deletePushSubscription(endpoint) : null;
      if (result) throw new Error(result.error);
      toast.success("Notificaciones desactivadas");
    }, "No se pudo completar la desactivación");
  }

  function handleTest() {
    run(async () => {
      const result = await sendTestPush();
      if (result) throw new Error(result.error);
      toast.success("Notificación enviada");
    }, "No se pudo enviar la prueba");
  }

  return (
    <div className="flex flex-col gap-3">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {STATUS_MESSAGES[status]}
      </p>
      {status === "off" && (
        <Button className="w-fit" disabled={isPending} onClick={handleEnable}>
          {isPending ? <Loader2Icon className="animate-spin" /> : <BellIcon />}
          Activar notificaciones
        </Button>
      )}
      {status === "on" && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={isPending} onClick={handleTest} variant="outline">
            {isPending ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <SendIcon />
            )}
            Enviar prueba
          </Button>
          <Button
            className="text-destructive hover:text-destructive"
            disabled={isPending}
            onClick={handleDisable}
            variant="outline"
          >
            <BellOffIcon />
            Desactivar
          </Button>
        </div>
      )}
    </div>
  );
}
