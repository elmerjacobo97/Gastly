"use client";

import { WalletCardsIcon } from "lucide-react";

import { CreateTransactionDialog } from "@/components/create-transaction-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { transactionAddLabel } from "@/features/transactions/lib/movements-labels";
import { type TransactionType } from "@/lib/transaction-types";
import { type Category } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";

const EMPTY_EVENTS: EventRef[] = [];

type MovementsEmptyStateProps = {
  typeFilter: "all" | TransactionType;
  categories: Category[];
  events?: EventRef[];
  defaultEventId?: string;
  lockEvent?: boolean;
  disableCreate?: boolean;
  disableCreateTitle?: string;
  title?: string;
  description?: string;
};

const EMPTY_COPY: Record<
  "all" | TransactionType,
  { title: string; description: string }
> = {
  income: {
    title: "Sin ingresos este mes",
    description: "Registra tu primer ingreso para controlar tus entradas.",
  },
  expense: {
    title: "Sin gastos este mes",
    description: "Registra tu primer gasto para controlar tus egresos.",
  },
  refund: {
    title: "Sin reembolsos este mes",
    description:
      "Registra devoluciones para descontarlas de tus gastos reales.",
  },
  all: {
    title: "Sin transacciones este mes",
    description:
      "Registra tu primer ingreso, gasto o reembolso para ver el resumen.",
  },
};

export function MovementsEmptyState({
  typeFilter,
  categories,
  events = EMPTY_EVENTS,
  defaultEventId,
  lockEvent = false,
  disableCreate = false,
  disableCreateTitle,
  title,
  description,
}: MovementsEmptyStateProps) {
  const copy = EMPTY_COPY[typeFilter];

  return (
    <Empty className="bg-muted/20">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <WalletCardsIcon />
        </EmptyMedia>
        <EmptyTitle>{title ?? copy.title}</EmptyTitle>
        <EmptyDescription>{description ?? copy.description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <CreateTransactionDialog
          categories={categories}
          events={events}
          defaultType={typeFilter === "all" ? "expense" : typeFilter}
          defaultEventId={defaultEventId}
          lockType={typeFilter !== "all"}
          lockEvent={lockEvent}
          disabled={disableCreate}
          disabledTitle={disableCreateTitle}
          triggerLabel={transactionAddLabel(typeFilter)}
        />
      </EmptyContent>
    </Empty>
  );
}
