import { createAuthedClient } from "../supabase-client.js"
import {
  DEFAULT_CURRENCY,
  UUID_REGEX,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isCurrency,
  normalizeText,
  parseMonth,
  promptConfirm,
  round2,
} from "../flags.js"
import {
  formatCurrency,
  formatPercent,
  writeError,
  writeJson,
  writeLine,
} from "../format.js"
import type { BudgetRecord, MonthlyBudgetTotalRecord } from "../types.js"

const PAGE_SIZE = 1000

const BUDGET_HELP = `Usage:
  eskala-cash budget [--month YYYY-MM] [--json]
  eskala-cash budget <subcommand> [options]

Subcommands:
  list          Show standing category budgets vs actual spending (default)
  set           Set or update a category budget limit
  delete        Delete a category budget limit
  total         Show or manage global monthly budget totals (set|delete)

Common options:
  --month <YYYY-MM>         Month to evaluate (defaults to current month)
  --json                    Output as JSON
`

const SET_HELP = `Usage:
  eskala-cash budget set --category <name> --amount <N> [--currency PEN|USD|MXN] [--json]
`

const TOTAL_HELP = `Usage:
  eskala-cash budget total [--month YYYY-MM] [--json]
  eskala-cash budget total set --amount <N> [--currency PEN|USD|MXN] [--json]
  eskala-cash budget total delete --currency <PEN|USD|MXN> [--yes] [--json]
`

export async function runBudget(args: string[]): Promise<void> {
  const first = args[0]

  if (first === "set") {
    await runSet(args.slice(1))
    return
  }
  if (first === "delete") {
    await runDelete(args.slice(1))
    return
  }
  if (first === "total") {
    await runTotal(args.slice(1))
    return
  }
  if (first === "list") {
    await runList(args.slice(1))
    return
  }
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${BUDGET_HELP}\n`)
    return
  }

  await runList(args)
}

async function fetchMonthExpenseTransactions(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  monthStart: string,
  monthEnd: string,
) {
  const transactions: {
    type: string
    category_id: string | null
    amount: number
    currency: string
  }[] = []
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
  return transactions
}

function getMonthBounds(monthStr: string | undefined) {
  const month = parseMonth(monthStr) ?? new Date()
  const year = month.getFullYear()
  const mo = month.getMonth() + 1
  const monthStart = `${year}-${String(mo).padStart(2, "0")}-01`
  const lastDay = new Date(year, mo, 0).getDate()
  const monthEnd = `${year}-${String(mo).padStart(2, "0")}-${lastDay}`
  const monthLabel = `${year}-${String(mo).padStart(2, "0")}`
  return { monthStart, monthEnd, monthLabel }
}

async function runList(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${BUDGET_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const monthStr = getFlagValue(args, "--month")
  const { monthStart, monthEnd, monthLabel } = getMonthBounds(monthStr)

  const { supabase } = await createAuthedClient()

  const { data: budgets, error: budgetError } = await supabase
    .from("budgets")
    .select("id, amount, currency, categories!inner(id, name, color, icon)")

  if (budgetError) throw new Error(budgetError.message)

  const transactions = await fetchMonthExpenseTransactions(
    supabase,
    monthStart,
    monthEnd,
  )

  const spentByCategory = new Map<string, number>()
  for (const tx of transactions) {
    const key = `${tx.category_id ?? "uncategorized"}:${tx.currency}`
    const current = spentByCategory.get(key) ?? 0
    const delta = tx.type === "refund" ? -Number(tx.amount) : Number(tx.amount)
    spentByCategory.set(key, current + delta)
  }

  const records: BudgetRecord[] = (budgets ?? []).map((row) => {
    const cat = Array.isArray(row.categories)
      ? (row.categories[0] as { id: string; name: string })
      : (row.categories as { id: string; name: string } | null)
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

async function resolveExpenseCategory(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  categoryName: string,
): Promise<{ id: string; name: string }> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", userId)
    .eq("type", "expense")

  if (error) throw new Error(error.message)
  const list = data ?? []
  const normalized = normalizeText(categoryName)

  const exact = list.find((c) => normalizeText(c.name) === normalized)
  if (exact) return exact

  const partial = list.filter((c) => normalizeText(c.name).includes(normalized))
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous category "${categoryName}". Matches: ${partial.map((c) => c.name).join(", ")}.`,
    )
  }

  throw new Error(
    `Expense category "${categoryName}" not found. Run: eskala-cash categories list --type expense`,
  )
}

async function runSet(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${SET_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const categoryName = getFlagValue(args, "--category")
  const amountStr = getFlagValue(args, "--amount")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY

  if (!categoryName) {
    writeError("--category is required")
    process.exitCode = 1
    return
  }
  const amount = Number(amountStr)
  if (!amountStr || !Number.isFinite(amount) || amount <= 0) {
    writeError("--amount is required and must be a positive number")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const category = await resolveExpenseCategory(
    supabase,
    session.userId,
    categoryName,
  )

  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: session.userId,
        category_id: category.id,
        currency,
        amount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,category_id,currency" },
    )
    .select("id, amount, currency")
    .single()

  if (error) throw new Error(error.message)

  const result = {
    id: data.id,
    categoryId: category.id,
    categoryName: category.name,
    amount: Number(data.amount),
    currency: data.currency,
  }

  if (json) {
    writeJson(result)
  } else {
    writeLine(
      `Budget set: ${result.categoryName} → ${formatCurrency(result.amount, result.currency)}/month`,
    )
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY
  const target = getPositionalArg(args)

  if (!target) {
    writeError(
      "Category name or budget ID required: eskala-cash budget delete <category-or-id>",
    )
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  let budgetId: string
  let label: string

  if (UUID_REGEX.test(target.trim())) {
    budgetId = target.trim()
    label = budgetId
  } else {
    const category = await resolveExpenseCategory(
      supabase,
      session.userId,
      target,
    )
    const { data, error } = await supabase
      .from("budgets")
      .select("id")
      .eq("user_id", session.userId)
      .eq("category_id", category.id)
      .eq("currency", currency)
      .maybeSingle()

    if (error) throw new Error(error.message)
    if (!data) {
      writeError(
        `No ${currency} budget found for category "${category.name}".`,
      )
      process.exitCode = 1
      return
    }
    budgetId = data.id
    label = `${category.name} (${currency})`
  }

  if (!yes) {
    const confirmed = await promptConfirm(`Delete budget for ${label}?`)
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase.from("budgets").delete().eq("id", budgetId)
  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: budgetId, deleted: true })
  } else {
    writeLine(`Budget for ${label} deleted.`)
  }
}

async function runTotal(args: string[]): Promise<void> {
  const sub = args[0]
  if (sub === "set") {
    await runTotalSet(args.slice(1))
    return
  }
  if (sub === "delete") {
    await runTotalDelete(args.slice(1))
    return
  }
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${TOTAL_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const monthStr = getFlagValue(args, "--month")
  const { monthStart, monthEnd, monthLabel } = getMonthBounds(monthStr)

  const { supabase } = await createAuthedClient()

  const { data: totals, error: totalsError } = await supabase
    .from("monthly_budget_totals")
    .select("id, currency, amount")
    .order("currency", { ascending: true })

  if (totalsError) throw new Error(totalsError.message)

  const transactions = await fetchMonthExpenseTransactions(
    supabase,
    monthStart,
    monthEnd,
  )

  const spentByCurrency = new Map<string, number>()
  for (const tx of transactions) {
    const delta = tx.type === "refund" ? -Number(tx.amount) : Number(tx.amount)
    spentByCurrency.set(
      tx.currency,
      (spentByCurrency.get(tx.currency) ?? 0) + delta,
    )
  }

  const records: MonthlyBudgetTotalRecord[] = (totals ?? []).map((row) => ({
    id: row.id,
    currency: row.currency,
    amount: Number(row.amount),
    spent: Math.max(0, round2(spentByCurrency.get(row.currency) ?? 0)),
    month: monthLabel,
  }))

  if (json) {
    writeJson(records)
    return
  }

  if (records.length === 0) {
    writeLine(`No global monthly budget limits set for ${monthLabel}.`)
    return
  }

  writeLine(`\nGlobal monthly budget for ${monthLabel}:\n`)
  for (const r of records) {
    const pct = r.amount > 0 ? (r.spent / r.amount) * 100 : 0
    const remaining = r.amount - r.spent
    writeLine(
      `  ${r.currency}  ${formatCurrency(r.spent, r.currency).padStart(12)} / ${formatCurrency(r.amount, r.currency).padStart(12)}  ${formatPercent(pct).padStart(6)}`,
    )
    if (remaining < 0) {
      writeLine(`    Over by ${formatCurrency(Math.abs(remaining), r.currency)}`)
    }
  }
}

async function runTotalSet(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const amountStr = getFlagValue(args, "--amount")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY

  const amount = Number(amountStr)
  if (!amountStr || !Number.isFinite(amount) || amount <= 0) {
    writeError("--amount is required and must be a positive number")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  const { data, error } = await supabase
    .from("monthly_budget_totals")
    .upsert(
      {
        user_id: session.userId,
        currency,
        amount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,currency" },
    )
    .select("id, currency, amount")
    .single()

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({
      id: data.id,
      currency: data.currency,
      amount: Number(data.amount),
    })
  } else {
    writeLine(
      `Global monthly budget set: ${formatCurrency(Number(data.amount), data.currency)}/month`,
    )
  }
}

async function runTotalDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY

  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const { data, error: fetchError } = await supabase
    .from("monthly_budget_totals")
    .select("id")
    .eq("user_id", session.userId)
    .eq("currency", currency)
    .maybeSingle()

  if (fetchError) throw new Error(fetchError.message)
  if (!data) {
    writeError(`No global monthly budget found for ${currency}.`)
    process.exitCode = 1
    return
  }

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete global monthly budget for ${currency}?`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase
    .from("monthly_budget_totals")
    .delete()
    .eq("id", data.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: data.id, currency, deleted: true })
  } else {
    writeLine(`Global monthly budget for ${currency} deleted.`)
  }
}
