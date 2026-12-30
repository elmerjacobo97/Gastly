import { createAuthedClient } from "../supabase-client.js"
import { getFlagValue, hasFlag, parseMonth } from "../flags.js"
import { formatCurrency, formatPercent, writeJson, writeLine } from "../format.js"
import type { BudgetRecord } from "../types.js"

const PAGE_SIZE = 1000

export async function runBudget(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`Usage:\n  eskala-cash budget [--month YYYY-MM] [--json]\n\nShow standing budget limits vs actual spending for the month.\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const monthStr = getFlagValue(args, "--month")
  const month = parseMonth(monthStr) ?? new Date()
  const year = month.getFullYear()
  const mo = month.getMonth() + 1
  const monthStart = `${year}-${String(mo).padStart(2, "0")}-01`
  const lastDay = new Date(year, mo, 0).getDate()
  const monthEnd = `${year}-${String(mo).padStart(2, "0")}-${lastDay}`
  const monthLabel = `${year}-${String(mo).padStart(2, "0")}`

  const { supabase } = await createAuthedClient()

  const { data: budgets, error: budgetError } = await supabase
    .from("budgets")
    .select("id, amount, currency, categories!inner(id, name, color, icon)")

  if (budgetError) throw new Error(budgetError.message)

  const transactions: { type: string; category_id: string | null; amount: number; currency: string }[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("transactions")
      .select("type, category_id, amount, currency, id")
      .in("type", ["expense", "refund"])
      .gte("occurred_on", monthStart)
      .lte("occurred_on", monthEnd)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw new Error(error.message)
    transactions.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) break
  }

  const spentByCategory = new Map<string, number>()
  for (const tx of transactions) {
    const key = `${tx.category_id ?? "uncategorized"}:${tx.currency}`
    const current = spentByCategory.get(key) ?? 0
    const delta = tx.type === "refund" ? -Number(tx.amount) : Number(tx.amount)
    spentByCategory.set(key, current + delta)
  }

  const records: BudgetRecord[] = (budgets ?? []).map((row) => {
    const cat = Array.isArray(row.categories)
      ? row.categories[0] as { id: string; name: string }
      : row.categories as { id: string; name: string } | null
    return {
      id: row.id,
      categoryName: cat?.name ?? "Unknown",
      amount: Number(row.amount),
      currency: row.currency,
      spent: Math.max(
        0,
        spentByCategory.get(`${cat?.id ?? "uncategorized"}:${row.currency}`) ??
          0,
      ),
      month: monthLabel,
    }
  })

  if (json) {
    writeJson(records)
  } else {
    if (records.length === 0) {
      writeLine(`No budgets set for ${monthLabel}.`)
      return
    }

    writeLine(`\nBudget for ${monthLabel}:\n`)
    for (const b of records) {
      const pct = b.amount > 0 ? (b.spent / b.amount) * 100 : 0
      const remaining = b.amount - b.spent
      const bar = pct >= 100 ? "!!!" : pct >= 80 ? "!" : "ok"
      writeLine(
        `  ${b.categoryName.padEnd(20)} ${formatCurrency(b.spent, b.currency).padStart(12)} / ${formatCurrency(b.amount, b.currency).padStart(12)}  ${formatPercent(pct).padStart(6)}  ${bar}`,
      )
      if (remaining < 0) {
        writeLine(`    Over by ${formatCurrency(Math.abs(remaining), b.currency)}`)
      }
    }
  }
}
