"use client";

import { type ReactNode, useMemo, useState } from "react";

import { CategoryIconBadge } from "@/components/category-icon-badge";
import { InlineRowActions } from "@/components/inline-row-actions";
import { StatusBadge } from "@/components/status-badge";
import { TableSearchInput } from "@/components/table-search-input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BudgetBar } from "@/features/budgets/components/budget-bar";
import { budgetTone } from "@/features/budgets/lib/budget-tone";
import { calculateBudgetProgress } from "@/features/budgets/lib/budget-calculations";
import { type CategoryBudget } from "@/features/budgets/types/budget-types";
import { formatCurrency, type CurrencyCode } from "@/lib/format";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

function BudgetStatusBadge({
  progress,
}: {
  progress: ReturnType<typeof calculateBudgetProgress>;
}) {
  if (progress.isOverBudget) {
    return <StatusBadge tone="danger">Excedido</StatusBadge>;
  }
  if (progress.isNearLimit) {
    return <StatusBadge tone="warning">Cerca del límite</StatusBadge>;
  }
  return <StatusBadge tone="muted">En rango</StatusBadge>;
}

type CategoryBudgetTableProps = {
  budgets: CategoryBudget[];
  currency: CurrencyCode;
  toolbarAction?: ReactNode;
  onEdit: (budget: CategoryBudget) => void;
  onDelete: (budget: CategoryBudget) => void;
};

export function CategoryBudgetTable({
  budgets,
  currency,
  toolbarAction,
  onEdit,
  onDelete,
}: CategoryBudgetTableProps) {
  const [query, setQuery] = useState("");

  const visibleBudgets = useMemo(
    () =>
      budgets.filter((budget) =>
        matchesQuery(query, budget.categoryName, budget.categoryDescription),
      ),
    [budgets, query],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <TableSearchInput value={query} onChange={setQuery} />
        {toolbarAction}
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoría</TableHead>
              <TableHead className="min-w-36">Progreso</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Gastado</TableHead>
              <TableHead className="text-right">Comprometido</TableHead>
              <TableHead className="text-right">Límite</TableHead>
              <TableHead className="text-right">Disponible</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleBudgets.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-24 text-center text-sm text-muted-foreground"
                >
                  Sin resultados.
                </TableCell>
              </TableRow>
            ) : (
              visibleBudgets.map((budget) => {
                const progress = calculateBudgetProgress(
                  budget.amount,
                  budget.spent,
                  budget.committed,
                );
                const tone = budgetTone(progress);

                return (
                  <TableRow key={budget.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <CategoryIconBadge
                          icon={budget.categoryIcon}
                          color={budget.categoryColor}
                          className="size-8 shrink-0 rounded-lg"
                        />
                        <div className="flex min-w-0 flex-col">
                          <span
                            className="line-clamp-2 max-w-48 font-medium whitespace-normal break-words"
                            title={budget.categoryName}
                          >
                            {budget.categoryName}
                          </span>
                          {budget.categoryDescription && (
                            <span
                              className="max-w-48 truncate text-xs text-muted-foreground"
                              title={budget.categoryDescription}
                            >
                              {budget.categoryDescription}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1.5">
                        <BudgetBar
                          label={`${budget.categoryName}: ${formatCurrency(budget.spent, currency)} gastados y ${formatCurrency(budget.committed, currency)} comprometidos de ${formatCurrency(budget.amount, currency)}`}
                          valueText={`${progress.percentage}% utilizado`}
                          spentPercentage={progress.spentBarPercentage}
                          totalPercentage={progress.barPercentage}
                          isOverBudget={progress.isOverBudget}
                          isNearLimit={progress.isNearLimit}
                          className="h-2"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <BudgetStatusBadge progress={progress} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCurrency(budget.spent, currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(budget.committed, currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatCurrency(budget.amount, currency)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium tabular-nums",
                        tone.text,
                      )}
                    >
                      {progress.isOverBudget ? "" : "+"}
                      {formatCurrency(progress.remaining, currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <InlineRowActions
                        onEdit={() => onEdit(budget)}
                        onDelete={() => onDelete(budget)}
                        editLabel={`Editar presupuesto de ${budget.categoryName}`}
                        deleteLabel={`Eliminar presupuesto de ${budget.categoryName}`}
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
