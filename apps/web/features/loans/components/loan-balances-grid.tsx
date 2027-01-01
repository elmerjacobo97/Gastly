"use client";

import { EyeIcon, PlusIcon, Share2Icon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ProgressCell } from "@/components/progress-cell";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SegmentedControl } from "@/components/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LoanDueDate } from "@/features/loans/components/loan-due-date";
import { netLabel, paidPercent } from "@/features/loans/lib/group-loans";
import { type LoanPersonGroup } from "@/features/loans/types/loan-types";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

type PersonFilter = "all" | "owed" | "owe" | "settled";

const PERSON_FILTER_OPTIONS: { value: PersonFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "owed", label: "Me deben" },
  { value: "owe", label: "Debo" },
  { value: "settled", label: "Saldadas" },
];

const LOAN_PERSON_COLUMNS = [
  { label: "Persona", right: false },
  { label: "Balance", right: false },
  { label: "Progreso", right: false },
  { label: "Fecha límite", right: false },
  { label: "Acciones", right: true },
] as const;

function matchesFilter(group: LoanPersonGroup, filter: PersonFilter) {
  if (filter === "settled") return group.isSettled;
  if (filter === "owed") return group.totals.some((total) => total.net > 0);
  if (filter === "owe") return group.totals.some((total) => total.net < 0);
  return true;
}

function netClass(net: number) {
  if (net > 0) return "text-positive";
  if (net < 0) return "text-destructive";
  return "text-muted-foreground";
}

function nextExpectedOn(group: LoanPersonGroup) {
  return (
    group.balances
      .filter((loan) => !loan.isSettled && loan.expectedOn)
      .map((loan) => loan.expectedOn!)
      .toSorted()[0] ?? null
  );
}

type LoanBalancesGridProps = {
  groups: LoanPersonGroup[];
  onAdd: (group: LoanPersonGroup) => void;
  onOpen: (group: LoanPersonGroup) => void;
  onEdit: (group: LoanPersonGroup) => void;
  onShareStatement: (group: LoanPersonGroup) => void;
  onDelete: (group: LoanPersonGroup) => void;
};

export function LoanBalancesGrid({
  groups,
  onAdd,
  onOpen,
  onEdit,
  onShareStatement,
  onDelete,
}: LoanBalancesGridProps) {
  const [filter, setFilter] = useState<PersonFilter>("all");
  const [query, setQuery] = useState("");

  const activeCount = groups.filter((group) => !group.isSettled).length;
  const settledCount = groups.length - activeCount;

  const visibleGroups = useMemo(
    () =>
      groups
        .filter(
          (group) =>
            matchesFilter(group, filter) &&
            matchesQuery(query, group.personName),
        )
        .toSorted((a, b) => Number(a.isSettled) - Number(b.isSettled)),
    [filter, groups, query],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Personas</CardTitle>
        <CardDescription>
          {activeCount} con saldo · {settledCount} saldada
          {settledCount !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TableSearchInput value={query} onChange={setQuery} />
          <SegmentedControl
            label="Filtrar personas"
            value={filter}
            onChange={setFilter}
            options={PERSON_FILTER_OPTIONS}
          />
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {LOAN_PERSON_COLUMNS.map((col) => (
                  <TableHead
                    key={col.label}
                    className={col.right ? "text-right" : undefined}
                  >
                    {col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleGroups.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    Sin resultados.
                  </TableCell>
                </TableRow>
              ) : (
                visibleGroups.map((group) => {
                  const href = `/loans/${encodeURIComponent(group.key)}`;
                  return (
                    <TableRow
                      key={group.key}
                      className={cn(group.isSettled && "opacity-85")}
                    >
                      <TableCell>
                        <Link
                          href={href}
                          className="block max-w-48 truncate font-medium hover:underline"
                        >
                          {group.personName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {group.totals.length === 0 ? (
                          <StatusBadge tone="muted">Saldado</StatusBadge>
                        ) : (
                          <div className="flex flex-col gap-0.5">
                            {group.totals.map((total) => (
                              <span
                                key={total.currency}
                                className={cn(
                                  "font-medium tabular-nums",
                                  netClass(total.net),
                                )}
                              >
                                {netLabel(total)}
                              </span>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {group.totals.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            {group.totals.map((total) => {
                              const pct = paidPercent(group, total.currency);
                              return (
                                <ProgressCell
                                  key={total.currency}
                                  percent={pct}
                                >
                                  {group.totals.length > 1
                                    ? `${total.currency} · ${pct}% pagado`
                                    : `${pct}% pagado`}
                                </ProgressCell>
                              );
                            })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <LoanDueDate
                          expectedOn={nextExpectedOn(group)}
                          isSettled={group.isSettled}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Préstamo, ${group.personName}`}
                            onClick={() => onAdd(group)}
                          >
                            <PlusIcon data-icon="inline-start" />
                            Préstamo
                          </Button>
                          <RowActionsMenu
                            itemName={group.personName}
                            editLabel="Editar persona"
                            onEdit={() => onEdit(group)}
                            onDelete={() => onDelete(group)}
                            additionalActions={[
                              {
                                icon: <EyeIcon />,
                                label: "Ver movimientos",
                                onSelect: () => onOpen(group),
                              },
                              {
                                icon: <Share2Icon />,
                                label: "Compartir PDF",
                                onSelect: () => onShareStatement(group),
                                separatorBefore: true,
                              },
                            ]}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
