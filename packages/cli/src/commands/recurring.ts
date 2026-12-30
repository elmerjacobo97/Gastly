import { createAuthedClient } from "../supabase-client.js"
import {
  DEFAULT_CURRENCY,
  UUID_REGEX,
  formatIsoDate,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isCurrency,
  isValidIsoDate,
  joinField,
  normalizeText,
  parseMonth,
  promptConfirm,
  todayString,
} from "../flags.js"
import {
  formatCurrency,
  formatDate,
  writeError,
  writeJson,
  writeLine,
} from "../format.js"
import type {
  CategoryType,
  RecurringFrequency,
  RecurringPaymentDetailRecord,
  RecurringPaymentHistoryEntry,
  RecurringPaymentKind,
  RecurringPaymentRecord,
} from "../types.js"

const FREQUENCIES = ["monthly", "custom_months", "yearly"] as const
const PAYMENT_KINDS = ["fixed", "variable"] as const
const RECURRING_TYPES = ["expense", "income"] as const
const STATUS_FILTERS = ["active", "paused", "all"] as const

const RECURRING_HELP = `Usage:
  eskala-cash recurring <subcommand> [options]

Subcommands:
  list      List recurring payments and income
  show      Show details and payment history for a recurring payment
  new       Create a new recurring payment or income
  update    Update an existing recurring payment
  pay       Register a payment/collection and advance next due date
  pause     Pause an active recurring payment
  resume    Reactivate a paused recurring payment
  delete    Delete a recurring payment

Common options:
  --json    Output as JSON
`

const LIST_HELP = `Usage:
  eskala-cash recurring list [options]

Options:
  --status <active|paused|all>  Filter by status (defaults to active)
  --type <expense|income>       Filter by type
  --month <YYYY-MM>             Check paid status for a specific month
  --json                        Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash recurring new -d <description> --amount <N> [options]

Required:
  -d, --description <text>      Name or description (min 2 chars)
  --amount <N>                  Estimated amount (must be > 0)

Optional:
  --type <expense|income>       Type (defaults to expense)
  --currency <PEN|USD|MXN>      Currency (defaults to PEN)
  --category <name>             Category name (defaults to first category of type)
  --frequency <monthly|yearly|custom_months>  Frequency (defaults to monthly)
  --interval <1..120>           Interval in months (for custom_months)
  --kind <fixed|variable>       Amount kind (defaults to fixed)
  --next-due <YYYY-MM-DD>       Next due date (defaults to today; future years supported)
  --notes <text>                Additional notes
  --json                        Output created recurring payment as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash recurring update <name-or-id> [options]

Options:
  -d, --description <text>      New description
  --amount <N>                  New estimated amount
  --type <expense|income>       New type
  --currency <PEN|USD|MXN>      New currency
  --category <name>             New category name
  --frequency <monthly|yearly|custom_months>  New frequency
  --interval <1..120>           New interval in months
  --kind <fixed|variable>       New amount kind
  --next-due <YYYY-MM-DD>       New next due date
  --notes <text|"">             New notes (use "" to clear)
  --json                        Output result as JSON
`

const PAY_HELP = `Usage:
  eskala-cash recurring pay <name-or-id> [options]

Options:
  --amount <N>                  Actual amount paid/collected (defaults to estimated)
  --currency <PEN|USD|MXN>      Actual currency (defaults to recurring currency)
  --date <YYYY-MM-DD>           Payment date (defaults to due date, or today if paying early)
  --notes <text>                Additional notes
  --json                        Output created transaction and next due date as JSON
`

const RESUME_HELP = `Usage:
  eskala-cash recurring resume <name-or-id> [options]

Options:
  --amount <N>                  Updated estimated amount
  --currency <PEN|USD|MXN>      Updated currency
  --frequency <monthly|yearly|custom_months>  Updated frequency
  --interval <1..120>           Updated interval in months
  --next-due <YYYY-MM-DD>       Updated next due date
  --json                        Output result as JSON
`

function isFrequency(value: string): value is RecurringFrequency {
  return (FREQUENCIES as readonly string[]).includes(value)
}

function isPaymentKind(value: string): value is RecurringPaymentKind {
  return (PAYMENT_KINDS as readonly string[]).includes(value)
}

function isRecurringType(value: string): value is CategoryType {
  return (RECURRING_TYPES as readonly string[]).includes(value)
}

export function advanceDueDate(
  currentDate: string,
  frequency: RecurringFrequency,
  intervalMonths: number,
): string {
  const [y, m, d] = currentDate.split("-").map(Number)
  if (frequency === "yearly") {
    const targetYear = y + 1
    const maxDay = new Date(targetYear, m, 0).getDate()
    return formatIsoDate(targetYear, m, Math.min(d, maxDay))
  }
  const step = frequency === "monthly" ? 1 : intervalMonths
  const currentLastDay = new Date(y, m, 0).getDate()
  const isMonthEnd = d === currentLastDay
  const totalMonths = m - 1 + step
  const targetYear = y + Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12) + 1
  const targetLastDay = new Date(targetYear, targetMonth, 0).getDate()
  const targetDay = isMonthEnd ? targetLastDay : Math.min(d, targetLastDay)
  return formatIsoDate(targetYear, targetMonth, targetDay)
}

function resolveIntervalMonths(
  frequency: RecurringFrequency,
  intervalMonths: number,
): number {
  if (frequency === "custom_months") return intervalMonths
  return frequency === "yearly" ? 12 : 1
}

function frequencyLabel(
  frequency: RecurringFrequency,
  intervalMonths: number,
): string {
  if (frequency === "yearly") return "yearly"
  if (frequency === "monthly") return "monthly"
  return `every ${intervalMonths}m`
}

type RawRecurringRow = {
  id: string
  amount: number | string
  currency: string
  description: string
  frequency: string
  interval_months: number
  payment_kind: string
  next_due_on: string
  billing_day: number
  notes: string | null
  is_active: boolean
  type: string
  category_id: string | null
  categories?: unknown
}

function mapRecurringRow(
  row: RawRecurringRow,
  paidMap?: Map<string, { occurredOn: string; amount: number; currency: string }>,
): RecurringPaymentRecord {
  const paid = paidMap?.get(row.id)
  return {
    id: row.id,
    description: row.description,
    amount: Number(row.amount),
    currency: row.currency,
    frequency: row.frequency as RecurringFrequency,
    intervalMonths: row.interval_months,
    paymentKind: row.payment_kind as RecurringPaymentKind,
    nextDueOn: row.next_due_on,
    billingDay: row.billing_day,
    isActive: row.is_active,
    type: row.type as CategoryType,
    categoryId: row.category_id,
    categoryName: joinField(row.categories, "name"),
    notes: row.notes,
    paidOn: paid?.occurredOn ?? null,
    paidAmount: paid?.amount ?? null,
    paidCurrency: paid?.currency ?? null,
  }
}

async function resolveCategoryId(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  categoryName: string | undefined,
  type: CategoryType,
): Promise<string> {
  if (!categoryName) {
    const { data, error } = await supabase
      .from("categories")
      .select("id")
      .eq("user_id", userId)
      .eq("type", type)
      .limit(1)
      .maybeSingle()

    if (error) throw new Error(error.message)
    if (!data) {
      throw new Error(
        `No ${type} categories found. Create one first: eskala-cash categories new --name "..." --type ${type}`,
      )
    }
    return data.id
  }

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", userId)
    .eq("type", type)

  if (error) throw new Error(error.message)
  const list = data ?? []
  const normalized = normalizeText(categoryName)

  const exact = list.find((c) => normalizeText(c.name) === normalized)
  if (exact) return exact.id

  const partial = list.filter((c) => normalizeText(c.name).includes(normalized))
  if (partial.length === 1) return partial[0].id
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous category "${categoryName}". Matches: ${partial.map((c) => c.name).join(", ")}.`,
    )
  }

  throw new Error(
    `Category "${categoryName}" (${type}) not found. Run: eskala-cash categories list --type ${type}`,
  )
}

async function resolveRecurringRow(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  nameOrId: string,
): Promise<RawRecurringRow> {
  const trimmed = nameOrId.trim()
  const selectCols =
    "id, amount, currency, description, frequency, interval_months, payment_kind, next_due_on, billing_day, notes, is_active, type, category_id, categories(name)"

  if (UUID_REGEX.test(trimmed)) {
    const { data, error } = await supabase
      .from("recurring_expenses")
      .select(selectCols)
      .eq("user_id", userId)
      .eq("id", trimmed)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (data) return data as RawRecurringRow
  }

  const { data, error } = await supabase
    .from("recurring_expenses")
    .select(selectCols)
    .eq("user_id", userId)

  if (error) throw new Error(error.message)
  const list = (data ?? []) as RawRecurringRow[]

  if (/^[0-9a-f]{4,}$/i.test(trimmed)) {
    const prefixMatches = list.filter((r) =>
      r.id.toLowerCase().startsWith(trimmed.toLowerCase()),
    )
    if (prefixMatches.length === 1) return prefixMatches[0]
    if (prefixMatches.length > 1) {
      throw new Error(
        `Ambiguous recurring ID "${nameOrId}". Matches: ${prefixMatches.map((r) => `${r.id.slice(0, 8)} (${r.description})`).join(", ")}.`,
      )
    }
  }

  const normalized = normalizeText(trimmed)
  const exact = list.find((r) => normalizeText(r.description) === normalized)
  if (exact) return exact

  const partial = list.filter((r) =>
    normalizeText(r.description).includes(normalized),
  )
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous recurring payment "${nameOrId}". Matches: ${partial.map((r) => r.description).join(", ")}. Use the exact name or ID.`,
    )
  }

  throw new Error(
    `Recurring payment "${nameOrId}" not found. Run: eskala-cash recurring list --status all`,
  )
}

export async function runRecurring(args: string[]): Promise<void> {
  const subcommand = args[0]
  const rest = args.slice(1)

  switch (subcommand) {
    case "list":
      await runList(rest)
      return
    case "show":
      await runShow(rest)
      return
    case "new":
      await runNew(rest)
      return
    case "update":
      await runUpdate(rest)
      return
    case "pay":
      await runPay(rest)
      return
    case "pause":
      await runPause(rest)
      return
    case "resume":
      await runResume(rest)
      return
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${RECURRING_HELP}\n`)
      return
  }
}

async function runList(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${LIST_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const statusFilter = getFlagValue(args, "--status") ?? "active"
  const typeFilter = getFlagValue(args, "--type")
  const monthStr = getFlagValue(args, "--month")

  if (!(STATUS_FILTERS as readonly string[]).includes(statusFilter)) {
    writeError("--status must be 'active', 'paused', or 'all'")
    process.exitCode = 1
    return
  }
  if (typeFilter && !isRecurringType(typeFilter)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }

  const targetMonth = parseMonth(monthStr) ?? new Date()
  if (monthStr && !parseMonth(monthStr)) {
    writeError("--month must be in YYYY-MM format")
    process.exitCode = 1
    return
  }
  const year = targetMonth.getFullYear()
  const mo = targetMonth.getMonth() + 1
  const monthStart = formatIsoDate(year, mo, 1)
  const monthEnd = formatIsoDate(year, mo, new Date(year, mo, 0).getDate())

  const { supabase } = await createAuthedClient()

  let query = supabase
    .from("recurring_expenses")
    .select(
      "id, amount, currency, description, frequency, interval_months, payment_kind, next_due_on, billing_day, notes, is_active, type, category_id, categories(name)",
    )
    .order("is_active", { ascending: false })
    .order("next_due_on", { ascending: true })

  if (statusFilter === "active") query = query.eq("is_active", true)
  else if (statusFilter === "paused") query = query.eq("is_active", false)

  if (typeFilter) query = query.eq("type", typeFilter)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const rows = (data ?? []) as RawRecurringRow[]
  const ids = rows
    .filter((r) => r.next_due_on > monthEnd)
    .map((r) => r.id)

  const paidMap = new Map<
    string,
    { occurredOn: string; amount: number; currency: string }
  >()
  if (ids.length > 0) {
    const { data: txData, error: txError } = await supabase
      .from("transactions")
      .select("recurring_expense_id, occurred_on, amount, currency")
      .in("recurring_expense_id", ids)
      .gte("occurred_on", monthStart)
      .lte("occurred_on", monthEnd)

    if (txError) throw new Error(txError.message)
    for (const tx of txData ?? []) {
      if (tx.recurring_expense_id) {
        paidMap.set(tx.recurring_expense_id, {
          occurredOn: tx.occurred_on,
          amount: Number(tx.amount),
          currency: tx.currency,
        })
      }
    }
  }

  const records = rows.map((row) => mapRecurringRow(row, paidMap))

  if (json) {
    writeJson(records)
    return
  }

  if (records.length === 0) {
    writeLine("No recurring payments found.")
    return
  }

  for (const rec of records) {
    const sign = rec.type === "income" ? "+" : "-"
    const freq = frequencyLabel(rec.frequency, rec.intervalMonths)
    const status = !rec.isActive
      ? " [paused]"
      : rec.paidOn
        ? ` [paid ${formatDate(rec.paidOn)}]`
        : ""
    const cat = rec.categoryName ? ` [${rec.categoryName}]` : ""
    writeLine(
      `${rec.id.slice(0, 8)}  ${sign}${formatCurrency(rec.amount, rec.currency).padStart(12)}  ` +
        `due ${formatDate(rec.nextDueOn)}  (${freq})  ${rec.description}${cat}${status}`,
    )
  }
  writeLine(`\n${records.length} recurring payment(s)`)
}

async function runShow(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring show <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const row = await resolveRecurringRow(supabase, session.userId, target)

  const { data: historyRows, error: historyError } = await supabase
    .from("transactions")
    .select("id, occurred_on, amount, currency, notes")
    .eq("recurring_expense_id", row.id)
    .order("occurred_on", { ascending: false })
    .limit(20)

  if (historyError) throw new Error(historyError.message)

  const history: RecurringPaymentHistoryEntry[] = (historyRows ?? []).map(
    (entry) => ({
      id: entry.id,
      occurredOn: entry.occurred_on,
      amount: Number(entry.amount),
      currency: entry.currency,
      notes: entry.notes,
    }),
  )

  const detail: RecurringPaymentDetailRecord = {
    ...mapRecurringRow(row),
    history,
  }

  if (json) {
    writeJson(detail)
    return
  }

  writeLine(
    `${detail.description} (${detail.type}, ${detail.isActive ? "active" : "paused"}) — ${detail.id}`,
  )
  writeLine(
    `  Amount: ${formatCurrency(detail.amount, detail.currency)} (${detail.paymentKind})`,
  )
  writeLine(
    `  Schedule: ${frequencyLabel(detail.frequency, detail.intervalMonths)} — next due ${formatDate(detail.nextDueOn)}`,
  )
  if (detail.categoryName) writeLine(`  Category: ${detail.categoryName}`)
  if (detail.notes) writeLine(`  Notes: ${detail.notes}`)
  if (detail.history.length > 0) {
    writeLine("\n  Recent payments:")
    for (const h of detail.history) {
      writeLine(
        `    ${formatDate(h.occurredOn)}  ${formatCurrency(h.amount, h.currency)}` +
          (h.notes ? `  (${h.notes})` : ""),
      )
    }
  }
}

async function runNew(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${NEW_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const description = (
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")
  )?.trim()
  const amountStr = getFlagValue(args, "--amount")
  const type = getFlagValue(args, "--type") ?? "expense"
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY
  const categoryName = getFlagValue(args, "--category")
  const rawFrequency = getFlagValue(args, "--frequency")
  const intervalStr = getFlagValue(args, "--interval")
  const paymentKind = getFlagValue(args, "--kind") ?? "fixed"
  const nextDueOn = getFlagValue(args, "--next-due") ?? todayString()
  const notes = getFlagValue(args, "--notes")

  if (!description || description.length < 2) {
    writeError("-d/--description is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  const amount = Number(amountStr)
  if (!amountStr || !Number.isFinite(amount) || amount <= 0) {
    writeError("--amount is required and must be a positive number")
    process.exitCode = 1
    return
  }
  if (!isRecurringType(type)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const frequency: string =
    rawFrequency ?? (intervalStr !== undefined ? "custom_months" : "monthly")
  if (!isFrequency(frequency)) {
    writeError("--frequency must be 'monthly', 'yearly', or 'custom_months'")
    process.exitCode = 1
    return
  }

  let intervalMonths = frequency === "yearly" ? 12 : 1
  if (frequency === "custom_months") {
    const parsed = Number(intervalStr)
    if (
      !intervalStr ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 120
    ) {
      writeError("--interval must be an integer between 1 and 120 for custom_months")
      process.exitCode = 1
      return
    }
    intervalMonths = parsed
  }

  if (!isPaymentKind(paymentKind)) {
    writeError("--kind must be 'fixed' or 'variable'")
    process.exitCode = 1
    return
  }
  if (!isValidIsoDate(nextDueOn)) {
    writeError("--next-due must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const categoryId = await resolveCategoryId(
    supabase,
    session.userId,
    categoryName,
    type,
  )
  const billingDay = Number(nextDueOn.split("-")[2])

  const { data, error } = await supabase
    .from("recurring_expenses")
    .insert({
      user_id: session.userId,
      category_id: categoryId,
      amount,
      currency,
      description,
      frequency,
      interval_months: resolveIntervalMonths(frequency, intervalMonths),
      payment_kind: paymentKind,
      next_due_on: nextDueOn,
      billing_day: billingDay,
      notes: notes || null,
      is_active: true,
      type,
    })
    .select(
      "id, amount, currency, description, frequency, interval_months, payment_kind, next_due_on, billing_day, notes, is_active, type, category_id, categories(name)",
    )
    .single()

  if (error) throw new Error(error.message)

  const record = mapRecurringRow(data as RawRecurringRow)
  if (json) {
    writeJson(record)
  } else {
    writeLine(`Recurring ${record.type} created: ${record.id}`)
    writeLine(
      `  ${record.description} — ${formatCurrency(record.amount, record.currency)} ` +
        `(${frequencyLabel(record.frequency, record.intervalMonths)}), next due ${formatDate(record.nextDueOn)}` +
        (record.categoryName ? ` [${record.categoryName}]` : ""),
    )
  }
}

async function runUpdate(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${UPDATE_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring update <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveRecurringRow(supabase, session.userId, target)

  const rawDesc =
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")
  const description = rawDesc !== undefined ? rawDesc.trim() : existing.description
  if (description.length < 2) {
    writeError("-d/--description must be at least 2 chars")
    process.exitCode = 1
    return
  }

  const amountStr = getFlagValue(args, "--amount")
  const amount = amountStr !== undefined ? Number(amountStr) : Number(existing.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    writeError("--amount must be a positive number")
    process.exitCode = 1
    return
  }

  const type = getFlagValue(args, "--type") ?? existing.type
  if (!isRecurringType(type)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }

  const currency = getFlagValue(args, "--currency") ?? existing.currency
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const rawFrequency = getFlagValue(args, "--frequency")
  const intervalStr = getFlagValue(args, "--interval")
  const frequency =
    rawFrequency ??
    (intervalStr !== undefined ? "custom_months" : existing.frequency)
  if (!isFrequency(frequency)) {
    writeError("--frequency must be 'monthly', 'yearly', or 'custom_months'")
    process.exitCode = 1
    return
  }

  let intervalMonths = existing.interval_months
  if (frequency === "custom_months") {
    const parsed =
      intervalStr !== undefined ? Number(intervalStr) : existing.interval_months
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
      writeError("--interval must be an integer between 1 and 120 for custom_months")
      process.exitCode = 1
      return
    }
    intervalMonths = parsed
  }

  const paymentKind = getFlagValue(args, "--kind") ?? existing.payment_kind
  if (!isPaymentKind(paymentKind)) {
    writeError("--kind must be 'fixed' or 'variable'")
    process.exitCode = 1
    return
  }

  const nextDueOn = getFlagValue(args, "--next-due") ?? existing.next_due_on
  if (!isValidIsoDate(nextDueOn)) {
    writeError("--next-due must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const rawNotes = getFlagValue(args, "--notes")
  const notes =
    rawNotes !== undefined ? (rawNotes === "" ? null : rawNotes) : existing.notes

  const categoryName = getFlagValue(args, "--category")
  let categoryId = existing.category_id
  if (categoryName !== undefined) {
    categoryId = await resolveCategoryId(
      supabase,
      session.userId,
      categoryName,
      type,
    )
  }

  const billingDay = Number(nextDueOn.split("-")[2])

  const { error } = await supabase
    .from("recurring_expenses")
    .update({
      category_id: categoryId,
      amount,
      currency,
      description,
      frequency,
      interval_months: resolveIntervalMonths(frequency, intervalMonths),
      payment_kind: paymentKind,
      next_due_on: nextDueOn,
      billing_day: billingDay,
      notes,
      type,
    })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, updated: true })
  } else {
    writeLine(`Recurring payment "${description}" updated.`)
  }
}

async function runPay(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${PAY_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring pay <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveRecurringRow(supabase, session.userId, target)

  if (!existing.category_id) {
    writeError(
      `Recurring payment "${existing.description}" has no category. Assign one first with recurring update --category.`,
    )
    process.exitCode = 1
    return
  }

  const amountStr = getFlagValue(args, "--amount")
  const amount = amountStr !== undefined ? Number(amountStr) : Number(existing.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    writeError("--amount must be a positive number")
    process.exitCode = 1
    return
  }

  const currency = getFlagValue(args, "--currency") ?? existing.currency
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const today = todayString()
  const defaultDate =
    existing.next_due_on > today ? today : existing.next_due_on || today
  const occurredOn = getFlagValue(args, "--date") ?? defaultDate
  if (!isValidIsoDate(occurredOn)) {
    writeError("--date must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const notes = getFlagValue(args, "--notes") ?? existing.notes

  const { data: txData, error: txError } = await supabase
    .from("transactions")
    .insert({
      user_id: session.userId,
      category_id: existing.category_id,
      recurring_expense_id: existing.id,
      type: existing.type === "income" ? "income" : "expense",
      amount,
      currency,
      description: existing.description,
      occurred_on: occurredOn,
      notes: notes || null,
    })
    .select("id")
    .single()

  if (txError) throw new Error(txError.message)

  const nextDueOn = advanceDueDate(
    existing.next_due_on,
    existing.frequency as RecurringFrequency,
    existing.interval_months,
  )
  const billingDay = Number(nextDueOn.split("-")[2])

  const { error: updateError } = await supabase
    .from("recurring_expenses")
    .update({
      next_due_on: nextDueOn,
      billing_day: billingDay,
    })
    .eq("id", existing.id)

  if (updateError) throw new Error(updateError.message)

  const result = {
    recurringId: existing.id,
    transactionId: txData.id,
    description: existing.description,
    type: existing.type,
    amount,
    currency,
    occurredOn,
    nextDueOn,
  }

  if (json) {
    writeJson(result)
  } else {
    writeLine(
      `Recorded ${existing.type === "income" ? "collection" : "payment"} for "${existing.description}": ` +
        `${formatCurrency(amount, currency)} on ${formatDate(occurredOn)}`,
    )
    writeLine(`  Transaction: ${txData.id}`)
    writeLine(`  Next due: ${formatDate(nextDueOn)}`)
  }
}

async function runPause(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring pause <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveRecurringRow(supabase, session.userId, target)

  const { error } = await supabase
    .from("recurring_expenses")
    .update({ is_active: false })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, description: existing.description, isActive: false })
  } else {
    writeLine(`Recurring payment "${existing.description}" paused.`)
  }
}

async function runResume(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${RESUME_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring resume <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveRecurringRow(supabase, session.userId, target)

  const amountStr = getFlagValue(args, "--amount")
  const amount = amountStr !== undefined ? Number(amountStr) : Number(existing.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    writeError("--amount must be a positive number")
    process.exitCode = 1
    return
  }

  const currency = getFlagValue(args, "--currency") ?? existing.currency
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const rawFrequency = getFlagValue(args, "--frequency")
  const intervalStr = getFlagValue(args, "--interval")
  const frequency =
    rawFrequency ??
    (intervalStr !== undefined ? "custom_months" : existing.frequency)
  if (!isFrequency(frequency)) {
    writeError("--frequency must be 'monthly', 'yearly', or 'custom_months'")
    process.exitCode = 1
    return
  }

  let intervalMonths = existing.interval_months
  if (frequency === "custom_months") {
    const parsed =
      intervalStr !== undefined ? Number(intervalStr) : existing.interval_months
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
      writeError("--interval must be an integer between 1 and 120 for custom_months")
      process.exitCode = 1
      return
    }
    intervalMonths = parsed
  }

  const nextDueOn = getFlagValue(args, "--next-due") ?? existing.next_due_on
  if (!isValidIsoDate(nextDueOn)) {
    writeError("--next-due must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const { error } = await supabase
    .from("recurring_expenses")
    .update({
      is_active: true,
      amount,
      currency,
      frequency,
      interval_months: resolveIntervalMonths(frequency, intervalMonths),
      next_due_on: nextDueOn,
      billing_day: Number(nextDueOn.split("-")[2]),
    })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({
      id: existing.id,
      description: existing.description,
      isActive: true,
      nextDueOn,
    })
  } else {
    writeLine(
      `Recurring payment "${existing.description}" resumed (next due ${formatDate(nextDueOn)}).`,
    )
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Recurring payment name or ID required: eskala-cash recurring delete <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveRecurringRow(supabase, session.userId, target)

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete recurring payment "${existing.description}"? Past transactions will be kept.`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase
    .from("recurring_expenses")
    .delete()
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, deleted: true })
  } else {
    writeLine(`Recurring payment "${existing.description}" deleted.`)
  }
}
