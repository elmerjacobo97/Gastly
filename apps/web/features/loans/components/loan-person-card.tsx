import { CopyIcon, EyeIcon, MessageCircleIcon, PlusIcon } from "lucide-react";

import { ProgressCell } from "@/components/progress-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LoanDueDate } from "@/features/loans/components/loan-due-date";
import { netLabel, paidPercent } from "@/features/loans/lib/group-loans";
import { type LoanPersonGroup } from "@/features/loans/types/loan-types";

function netClass(net: number) {
  if (net > 0) return "text-emerald-600 dark:text-emerald-400";
  if (net < 0) return "text-destructive";
  return "text-muted-foreground";
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function nextExpectedOn(group: LoanPersonGroup) {
  return (
    group.balances
      .filter((loan) => !loan.isSettled && loan.expectedOn)
      .map((loan) => loan.expectedOn!)
      .toSorted()[0] ?? null
  );
}

type LoanPersonCardProps = {
  group: LoanPersonGroup;
  onAdd: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onCopyStatement: () => void;
  onShareStatement: () => void;
  onDelete: () => void;
};

export function LoanPersonCard({
  group,
  onAdd,
  onOpen,
  onEdit,
  onCopyStatement,
  onShareStatement,
  onDelete,
}: LoanPersonCardProps) {
  return (
    <div
      className={`relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50 ${group.isSettled ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-3">
        <Avatar>
          <AvatarFallback>{initialsOf(group.personName)}</AvatarFallback>
        </Avatar>
        <button
          className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium after:absolute after:inset-0 after:content-['']"
          onClick={onOpen}
          type="button"
        >
          {group.personName}
        </button>
        <div className="relative z-10">
          <RowActionsMenu
            additionalActions={[
              {
                icon: <PlusIcon />,
                label: "Registrar préstamo",
                onSelect: onAdd,
              },
              { icon: <EyeIcon />, label: "Ver movimientos", onSelect: onOpen },
              {
                icon: <CopyIcon />,
                label: "Copiar estado de cuenta",
                onSelect: onCopyStatement,
                separatorBefore: true,
              },
              {
                icon: <MessageCircleIcon />,
                label: "Enviar por WhatsApp",
                onSelect: onShareStatement,
              },
            ]}
            className="text-muted-foreground data-[state=open]:bg-muted"
            editLabel="Editar persona"
            onDelete={onDelete}
            onEdit={onEdit}
          />
        </div>
      </div>

      {group.totals.length === 0 ? (
        <StatusBadge tone="muted">Saldado</StatusBadge>
      ) : (
        group.totals.map((total) => (
          <div className="flex flex-col gap-1.5" key={total.currency}>
            <span
              className={`text-lg font-semibold tabular-nums ${netClass(total.net)}`}
            >
              {netLabel(total)}
            </span>
            <ProgressCell percent={paidPercent(group, total.currency)}>
              {paidPercent(group, total.currency)}% pagado
            </ProgressCell>
          </div>
        ))
      )}

      <LoanDueDate
        expectedOn={nextExpectedOn(group)}
        isSettled={group.isSettled}
      />
    </div>
  );
}
