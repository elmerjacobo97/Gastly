"use client";

import { useMemo, useState } from "react";

import { TableSearchInput } from "@/components/table-search-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { LoanPersonCard } from "@/features/loans/components/loan-person-card";
import { type LoanPersonGroup } from "@/features/loans/types/loan-types";
import { matchesQuery } from "@/lib/search";

type PersonFilter = "all" | "owed" | "owe" | "settled";

const PERSON_FILTER_OPTIONS: { value: PersonFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "owed", label: "Me deben" },
  { value: "owe", label: "Debo" },
  { value: "settled", label: "Saldadas" },
];

function matchesFilter(group: LoanPersonGroup, filter: PersonFilter) {
  if (filter === "settled") return group.isSettled;
  if (filter === "owed") return group.totals.some((total) => total.net > 0);
  if (filter === "owe") return group.totals.some((total) => total.net < 0);
  return true;
}

type LoanBalancesGridProps = {
  groups: LoanPersonGroup[];
  onAdd: (group: LoanPersonGroup) => void;
  onOpen: (group: LoanPersonGroup) => void;
  onEdit: (group: LoanPersonGroup) => void;
  onCopyStatement: (group: LoanPersonGroup) => void;
  onShareStatement: (group: LoanPersonGroup) => void;
  onDelete: (group: LoanPersonGroup) => void;
};

export function LoanBalancesGrid({
  groups,
  onAdd,
  onOpen,
  onEdit,
  onCopyStatement,
  onShareStatement,
  onDelete,
}: LoanBalancesGridProps) {
  const [filter, setFilter] = useState<PersonFilter>("all");
  const [query, setQuery] = useState("");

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
          {visibleGroups.length}{" "}
          {visibleGroups.length === 1 ? "persona" : "personas"} · toca una para
          ver sus movimientos
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <TableSearchInput value={query} onChange={setQuery} />
          <SegmentedControl
            value={filter}
            onChange={setFilter}
            options={PERSON_FILTER_OPTIONS}
          />
        </div>

        {visibleGroups.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Sin resultados.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleGroups.map((group) => (
              <LoanPersonCard
                group={group}
                key={group.key}
                onAdd={() => onAdd(group)}
                onCopyStatement={() => onCopyStatement(group)}
                onDelete={() => onDelete(group)}
                onEdit={() => onEdit(group)}
                onOpen={() => onOpen(group)}
                onShareStatement={() => onShareStatement(group)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
