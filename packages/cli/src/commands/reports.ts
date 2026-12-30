import { createAuthedClient } from "../supabase-client.js"
import {
  formatIsoDate,
  getFlagValue,
  hasFlag,
  isCurrency,
  isValidIsoDate,
  joinField,
  parseMonth,
  round2,
} from "../flags.js"
import {
  formatCurrency,
  formatDate,
  formatPercent,
  writeError,
  writeJson,
  writeLine,
} from "../format.js"
import type {
  CategoryType,
  ReportCategoryPoint,
  ReportCurrencySummary,
  ReportMonthlyPoint,
  ReportSummaryRecord,
  ReportTopExpense,
  TransactionType,
} from "../types.js"

const PAGE_SIZE = 1000
const PERIODS = ["1m", "3m", "6m", "year", "last-year"] as const
type Period = (typeof PERIODS)[number]

const REPORTS_HELP = `Usage:
  eskala-cash reports [options]

Options:
  --period <1m|3m|6m|year|last-year>  Preset date range (defaults to 1m)
  --month <YYYY-MM>                   Report for a specific month
  --from <YYYY-MM-DD>                 Custom start date
  --to <YYYY-MM-DD>                   Custom end date
  --currency <PEN|USD|MXN>            Filter to a single currency
  --type <expense|income>             Category breakdown type (defaults to expense)
  --top <N>                           Number of top expenses to include (defaults to 5)
  --json                              Output as JSON
`

function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value)
}

export function resolveReportRange(
  opts: {
    period?: string
    month?: string
    from?: string
    to?: string
  },
  now: Date = new Date(),
): { from: string; to: string; label: string } {
  if (opts.month) {
    const parsed = parseMonth(opts.month)
    if (!parsed) {
      throw new Error("--month must be in YYYY-MM format")
    }
    const y = parsed.getFullYear()
    const m = parsed.getMonth() + 1
    const lastDay = new Date(y, m, 0).getDate()
    return {
      from: formatIsoDate(y, m, 1),
      to: formatIsoDate(y, m, lastDay),
      label: opts.month,
    }
  }

  if (opts.from || opts.to) {
    const today = formatIsoDate(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
    )
    const from = opts.from ?? formatIsoDate(now.getFullYear(), now.getMonth() + 1, 1)
    const to = opts.to ?? today
    if (!isValidIsoDate(from)) {
      throw new Error("--from must be a valid YYYY-MM-DD date")
    }
    if (!isValidIsoDate(to)) {
      throw new Error("--to must be a valid YYYY-MM-DD date")
    }
    if (to < from) {
      throw new Error("--to must be on or after --from")
    }
    return { from, to, label: `${from} to ${to}` }
  }

  const periodStr = opts.period ?? "1m"
  if (!isPeriod(periodStr)) {
    throw new Error("--period must be 1m, 3m, 6m, year, or last-year")
  }

  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const currentMonthEnd = formatIsoDate(y, m, new Date(y, m, 0).getDate())

  switch (periodStr) {
    case "1m":
      return {
        from: formatIsoDate(y, m, 1),
        to: currentMonthEnd,
        label: `${y}-${String(m).padStart(2, "0")}`,
      }
    case "3m": {
      const start = new Date(y, m - 3, 1)
      return {
        from: formatIsoDate(start.getFullYear(), start.getMonth() + 1, 1),
        to: currentMonthEnd,
        label: "Last 3 months",
      }
    }
    case "6m": {
      const start = new Date(y, m - 6, 1)
      return {
        from: formatIsoDate(start.getFullYear(), start.getMonth() + 1, 1),
        to: currentMonthEnd,
        label: "Last 6 months",
      }
    }
    case "year":
      return {
        from: formatIsoDate(y, 1, 1),
        to: formatIsoDate(y, 12, 31),
        label: `Year ${y}`,
      }
    case "last-year":
      return {
        from: formatIsoDate(y - 1, 1, 1),
        to: formatIsoDate(y - 1, 12, 31),
        label: `Year ${y - 1}`,
      }
  }
}

type RawReportTx = {
  id: string
  type: TransactionType
  amount: number | string
  currency: string
  description: string
  occurred_on: string
  recurring_expense_id: string | null
  categories?: unknown
}

export function buildCurrencyReport(
  currency: string,
  txs: RawReportTx[],
  breakdownType: CategoryType,
  topLimit: number,
): ReportCurrencySummary {
  let income = 0
  let grossExpenses = 0
  let refunds = 0
  let recurringExpenses = 0
  let rawVariableExpenses = 0

  const monthMap = new Map<
    string,
    { income: number; expenses: number; recurring: number; variable: number }
  >()
  const categoryMap = new Map<string, { amount: number; count: number }>()
  const expenseItems: ReportTopExpense[] = []

  for (const tx of txs) {
    const amount = Number(tx.amount)
    const monthKey = tx.occurred_on.slice(0, 7)
    const monthEntry = monthMap.get(monthKey) ?? {
      income: 0,
      expenses: 0,
      recurring: 0,
      variable: 0,
    }
    const categoryName = joinField(tx.categories, "name") ?? "Sin categoría"

    if (tx.type === "income") {
      income += amount
      monthEntry.income += amount
      if (breakdownType === "income") {
        const cat = categoryMap.get(categoryName) ?? { amount: 0, count: 0 }
        cat.amount += amount
        cat.count += 1
        categoryMap.set(categoryName, cat)
      }
    } else if (tx.type === "refund") {
      refunds += amount
      monthEntry.expenses -= amount
      monthEntry.variable -= amount
      if (breakdownType === "expense") {
        const cat = categoryMap.get(categoryName) ?? { amount: 0, count: 0 }
        cat.amount -= amount
        cat.count += 1
        categoryMap.set(categoryName, cat)
      }
    } else {
      grossExpenses += amount
      monthEntry.expenses += amount
      if (tx.recurring_expense_id) {
        recurringExpenses += amount
        monthEntry.recurring += amount
      } else {
        rawVariableExpenses += amount
        monthEntry.variable += amount
      }
      if (breakdownType === "expense") {
        const cat = categoryMap.get(categoryName) ?? { amount: 0, count: 0 }
        cat.amount += amount
        cat.count += 1
        categoryMap.set(categoryName, cat)
      }
      expenseItems.push({
        id: tx.id,
        description: tx.description,
        amount: round2(amount),
        occurredOn: tx.occurred_on,
        categoryName: joinField(tx.categories, "name"),
      })
    }

    monthMap.set(monthKey, monthEntry)
  }

  const rawNetExpenses = grossExpenses - refunds
  const netExpenses = Math.max(0, round2(rawNetExpenses))
  const balance = round2(income - rawNetExpenses)
  const savingsRate = income > 0 ? Math.round((balance / income) * 100) : 0
  const variableExpenses = Math.max(0, round2(rawVariableExpenses - refunds))

  const monthly: ReportMonthlyPoint[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => {
      const mExpenses = Math.max(0, round2(data.expenses))
      return {
        month,
        income: round2(data.income),
        expenses: mExpenses,
        balance: round2(data.income - data.expenses),
        recurring: round2(data.recurring),
        variable: Math.max(0, round2(data.variable)),
      }
    })

  const positiveCategories = Array.from(categoryMap.entries()).filter(
    ([, entry]) => entry.amount > 0,
  )
  const catTotal = positiveCategories.reduce(
    (sum, [, entry]) => sum + entry.amount,
    0,
  )
  const categories: ReportCategoryPoint[] = positiveCategories
    .map(([categoryName, entry]) => ({
      categoryName,
      amount: round2(entry.amount),
      count: entry.count,
      share: catTotal > 0 ? Math.round((entry.amount / catTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)

  const topExpenses = expenseItems
    .sort((a, b) => b.amount - a.amount)
    .slice(0, topLimit)

  return {
    currency,
    income: round2(income),
    grossExpenses: round2(grossExpenses),
    refunds: round2(refunds),
    netExpenses,
    balance,
    savingsRate,
    recurringExpenses: round2(recurringExpenses),
    variableExpenses,
    transactionCount: txs.length,
    monthly,
    categories,
    topExpenses,
  }
}

export async function runReports(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${REPORTS_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const period = getFlagValue(args, "--period")
  const month = getFlagValue(args, "--month")
  const fromFlag = getFlagValue(args, "--from")
  const toFlag = getFlagValue(args, "--to")
  const currencyFilter = getFlagValue(args, "--currency")
  const rawType = getFlagValue(args, "--type") ?? "expense"
  const topStr = getFlagValue(args, "--top")

  if (currencyFilter && !isCurrency(currencyFilter)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }
  if (rawType !== "expense" && rawType !== "income") {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }
  const topLimit = topStr !== undefined ? Number(topStr) : 5
  if (!Number.isInteger(topLimit) || topLimit < 0 || topLimit > 50) {
    writeError("--top must be an integer between 0 and 50")
    process.exitCode = 1
    return
  }

  let range: { from: string; to: string; label: string }
  try {
    range = resolveReportRange({
      period,
      month,
      from: fromFlag,
      to: toFlag,
    })
  } catch (err: unknown) {
    writeError(err instanceof Error ? err.message : String(err))
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()

  const rows: RawReportTx[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from("transactions")
      .select(
        "id, type, amount, currency, description, occurred_on, recurring_expense_id, categories(name)",
      )
      .gte("occurred_on", range.from)
      .lte("occurred_on", range.to)
      .order("occurred_on", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)

    if (currencyFilter) query = query.eq("currency", currencyFilter)

    const { data, error } = await query
    if (error) throw new Error(error.message)
    const batch = (data ?? []) as RawReportTx[]
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) break
  }

  const byCurrency = new Map<string, RawReportTx[]>()
  for (const row of rows) {
    const list = byCurrency.get(row.currency) ?? []
    list.push(row)
    byCurrency.set(row.currency, list)
  }

  const currencyOrder = Array.from(byCurrency.keys()).sort((a, b) => {
    if (a === "PEN") return -1
    if (b === "PEN") return 1
    return a.localeCompare(b)
  })

  const currencies = currencyOrder.map((cur) =>
    buildCurrencyReport(cur, byCurrency.get(cur) ?? [], rawType, topLimit),
  )

  const report: ReportSummaryRecord = {
    from: range.from,
    to: range.to,
    label: range.label,
    breakdownType: rawType,
    currencies,
  }

  if (json) {
    writeJson(report)
    return
  }

  writeLine(`\nReport: ${report.label} (${report.from} → ${report.to})`)
  if (currencies.length === 0) {
    writeLine("No transactions in this period.")
    return
  }

  for (const cur of currencies) {
    writeLine(`\n=== ${cur.currency} (${cur.transactionCount} movement(s)) ===`)
    writeLine(`  Income:     ${formatCurrency(cur.income, cur.currency)}`)
    writeLine(
      `  Expenses:   ${formatCurrency(cur.netExpenses, cur.currency)}` +
        (cur.refunds > 0
          ? ` (gross ${formatCurrency(cur.grossExpenses, cur.currency)} - refunds ${formatCurrency(cur.refunds, cur.currency)})`
          : ""),
    )
    writeLine(
      `  Balance:    ${formatCurrency(cur.balance, cur.currency)} (savings rate: ${formatPercent(cur.savingsRate)})`,
    )
    writeLine(
      `  Split:      recurring ${formatCurrency(cur.recurringExpenses, cur.currency)} · variable ${formatCurrency(cur.variableExpenses, cur.currency)}`,
    )

    if (cur.monthly.length > 1) {
      writeLine("\n  Monthly trend:")
      for (const m of cur.monthly) {
        writeLine(
          `    ${m.month}  +${formatCurrency(m.income, cur.currency).padStart(12)}  -${formatCurrency(m.expenses, cur.currency).padStart(12)}  net ${formatCurrency(m.balance, cur.currency).padStart(12)}`,
        )
      }
    }

    if (cur.categories.length > 0) {
      writeLine(
        `\n  Categories (${rawType === "income" ? "income" : "net expenses"}):`,
      )
      for (const cat of cur.categories.slice(0, 10)) {
        writeLine(
          `    ${cat.categoryName.padEnd(20)} ${formatCurrency(cat.amount, cur.currency).padStart(12)}  (${cat.share}%, ${cat.count} mov)`,
        )
      }
    }

    if (cur.topExpenses.length > 0) {
      writeLine(`\n  Top expenses:`)
      for (const exp of cur.topExpenses) {
        writeLine(
          `    ${exp.id.slice(0, 8)}  ${formatCurrency(exp.amount, cur.currency).padStart(12)}  ${formatDate(exp.occurredOn)}  ${exp.description}` +
            (exp.categoryName ? ` [${exp.categoryName}]` : ""),
        )
      }
    }
  }
}
