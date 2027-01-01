"use client";

import {
  CheckCircle2Icon,
  ClockIcon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  MailIcon,
  UnlinkIcon,
} from "lucide-react";
import { type ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  fillGmailScript,
  type GmailScriptFiles,
  loadGmailScriptTemplate,
} from "@/features/payment-alerts/lib/gmail-script";
import {
  createPaymentAlertConnection,
  deletePaymentAlertConnection,
} from "@/features/payment-alerts/server/actions";
import { type PaymentAlertConnection } from "@/features/payment-alerts/types/payment-alert-types";
import { unwrapAction } from "@/lib/action-result";

const NEW_SCRIPT_URL = "https://script.google.com/create";

const syncDateFormatter = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Lima",
});

type GmailConnectProps = {
  connection: PaymentAlertConnection | null;
  endpoint: string;
};

export function GmailConnect({ connection, endpoint }: GmailConnectProps) {
  const [files, setFiles] = useState<GmailScriptFiles | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    "regenerate" | "disconnect" | null
  >(null);
  const [isPending, startTransition] = useTransition();

  function handleGenerate() {
    startTransition(async () => {
      try {
        // Load first: creating the key turns off the script in use.
        const template = await loadGmailScriptTemplate();
        const token = unwrapAction(await createPaymentAlertConnection());
        setFiles({
          code: fillGmailScript(template.code, { endpoint, token }),
          manifest: template.manifest,
        });
        setConfirmAction(null);
      } catch (error) {
        toast.error("No se pudo generar el script", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  function handleDisconnect() {
    startTransition(async () => {
      try {
        unwrapAction(await deletePaymentAlertConnection());
        setFiles(null);
        setConfirmAction(null);
        toast.success("Correos desconectados");
      } catch (error) {
        toast.error("No se pudo desconectar", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {connection && (
        <ConnectionStatus
          lastSyncedAt={connection.lastSyncedAt}
          disabled={isPending}
          onDisconnect={() => setConfirmAction("disconnect")}
        />
      )}

      {files ? (
        <SetupSteps files={files} />
      ) : (
        <>
          {!connection && (
            <p className="text-sm text-muted-foreground">
              Un script en tu propia cuenta de Google busca solo esos avisos y
              envía los datos del pago: banco, monto, fecha, nombre y número de
              operación. El correo nunca sale de tu cuenta.
            </p>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-fit gap-2"
            disabled={isPending}
            onClick={() =>
              connection ? setConfirmAction("regenerate") : handleGenerate()
            }
          >
            {isPending ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <MailIcon className="size-4" />
            )}
            {connection ? "Generar otro script" : "Generar script"}
          </Button>
        </>
      )}

      <ConfirmDialog
        open={confirmAction === "regenerate"}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title="¿Generar otro script?"
        description="El script que usas ahora dejará de funcionar. Tendrás que pegar el nuevo en Google."
        confirmLabel="Generar"
        pending={isPending}
        onConfirm={handleGenerate}
      />
      <ConfirmDialog
        open={confirmAction === "disconnect"}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title="¿Desconectar tus correos?"
        description="Dejarán de llegar avisos nuevos. Los que ya están por confirmar se quedan. Borra también el script en Google para que no siga intentando."
        confirmLabel="Desconectar"
        pending={isPending}
        onConfirm={handleDisconnect}
      />
    </div>
  );
}

function ConnectionStatus({
  lastSyncedAt,
  disabled,
  onDisconnect,
}: {
  lastSyncedAt: string | null;
  disabled: boolean;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border p-4">
      <div className="flex items-center gap-3">
        <div
          className={
            lastSyncedAt
              ? "flex size-9 shrink-0 items-center justify-center rounded-full bg-positive/10 text-positive"
              : "flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          }
        >
          {lastSyncedAt ? (
            <CheckCircle2Icon className="size-5" />
          ) : (
            <ClockIcon className="size-5" />
          )}
        </div>
        <div>
          <p className="text-sm font-medium">
            {lastSyncedAt ? "Gmail conectado" : "Falta activarlo en Google"}
          </p>
          <p className="text-xs text-muted-foreground">
            {lastSyncedAt
              ? `Última revisión: ${syncDateFormatter.format(new Date(lastSyncedAt))}`
              : "Ejecuta setup y recarga esta página."}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={onDisconnect}
        className="text-destructive hover:text-destructive"
      >
        <UnlinkIcon className="size-4" />
        Desconectar
      </Button>
    </div>
  );
}

function SetupSteps({ files }: { files: GmailScriptFiles }) {
  return (
    <>
      <SetupStep number={1} title="Crea el proyecto en Google">
        <p className="text-sm text-muted-foreground">
          Hazlo en una computadora, con la cuenta de Gmail donde te llegan los
          avisos.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-fit gap-2"
          render={
            <a
              href={NEW_SCRIPT_URL}
              aria-label="Abrir Google Apps Script"
              target="_blank"
              rel="noopener noreferrer"
            />
          }
          nativeButton={false}
        >
          <ExternalLinkIcon className="size-3.5" />
          Abrir Apps Script
        </Button>
      </SetupStep>

      <SetupStep number={2} title="Pega el código en Code.gs">
        <p className="text-sm text-muted-foreground">
          Borra lo que hay y pega esto. Incluye tu clave: no lo compartas.
        </p>
        <CopyButton text={files.code} label="Copiar código" />
      </SetupStep>

      <SetupStep number={3} title="Pega los permisos en appsscript.json">
        <p className="text-sm text-muted-foreground">
          En Configuración del proyecto (el engranaje), activa &quot;Mostrar el
          archivo de manifiesto appsscript.json&quot;. Vuelve al editor y
          reemplaza su contenido. Así Google solo da permiso de lectura.
        </p>
        <CopyButton text={files.manifest} label="Copiar permisos" />
      </SetupStep>

      <SetupStep number={4} title="Ejecuta setup">
        <p className="text-sm text-muted-foreground">
          Guarda, elige la función <code className="font-mono">setup</code>,
          presiona Ejecutar y autoriza. Google avisará que la app no está
          verificada: es tu propio script. Luego recarga esta página.
        </p>
      </SetupStep>
    </>
  );
}

function SetupStep({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
          {number}
        </span>
        <p className="text-sm font-medium">{title}</p>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copiado al portapapeles");
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="w-fit gap-2"
      onClick={handleCopy}
    >
      <CopyIcon className="size-4" />
      {label}
    </Button>
  );
}
