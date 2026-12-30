"use client";

import { useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CategoryIconBadge } from "@/components/category-icon-badge";
import { MonthlyIncomeExpenseChart } from "@/components/monthly-income-expense-chart";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type CategoryTotal,
  type MonthlyTotal,
} from "@/features/transactions/server/charts-queries";
import {
  CURRENCY_CODES,
  formatCurrency,
  type CurrencyCode,
} from "@/lib/format";

type DashboardChartsProps = {
  monthlyData?: MonthlyTotal[];
  categoryData?: CategoryTotal[];
};

function CategoryRanking({
  data,
  currency,
}: {
  data: CategoryTotal[];
  currency: CurrencyCode;
}) {
  const largestValue = Math.max(...data.map((category) => category.value));

  return (
    <ul className="flex flex-col gap-4">
      {data.map((category) => (
        <li
          key={`${category.currency}:${category.name}`}
          className="flex items-center gap-3"
        >
          <CategoryIconBadge
            icon={category.icon}
            color={category.categoryColor}
            className="size-8 shrink-0 rounded-md"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{category.name}</span>
              <span className="font-medium tabular-nums">
                {formatCurrency(category.value, currency)}
              </span>
            </div>
            <div aria-hidden="true" className="stepped-track h-1.5 bg-muted">
              <div
                className="h-full bg-(--chart-2)"
                style={{ width: `${(category.value / largestValue) * 100}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardChartsView({
  monthlyData,
  categoryData,
}: DashboardChartsProps) {
  const availableCurrencies = CURRENCY_CODES.filter(
    (currency) =>
      monthlyData?.some((item) => item.currency === currency) ||
      categoryData?.some((item) => item.currency === currency),
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    availableCurrencies[0] ?? "PEN",
  );
  const filteredMonthlyData = monthlyData?.filter(
    (item) => item.currency === currency,
  );
  const filteredCategoryData = categoryData?.filter(
    (item) => item.currency === currency,
  );

  return (
    <section className="flex min-w-0 flex-col gap-4">
      {availableCurrencies.length > 1 && (
        <div className="flex justify-end">
          <div role="group" aria-label="Moneda de gráficos">
            <SegmentedControl
              value={currency}
              onChange={setCurrency}
              options={availableCurrencies.map((code) => ({
                value: code,
                label: code,
              }))}
            />
          </div>
        </div>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Últimos 6 meses</CardTitle>
            <CardDescription>
              Ingresos vs gastos por mes · {currency}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredMonthlyData ? (
              <MonthlyIncomeExpenseChart
                data={filteredMonthlyData}
                currency={currency}
              />
            ) : (
              <Skeleton className="h-52 w-full rounded-lg" />
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Gastos por categoría</CardTitle>
            <CardDescription>Top 5 del mes actual · {currency}</CardDescription>
          </CardHeader>
          <CardContent>
            {filteredCategoryData && filteredCategoryData.length > 0 ? (
              <CategoryRanking
                data={filteredCategoryData}
                currency={currency}
              />
            ) : (
              <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
                Sin gastos este mes
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
