import { createAuthedClient } from "../supabase-client.js"
import { getFlagValue, hasFlag, promptConfirm } from "../flags.js"
import {
  formatCurrency,
  formatDate,
  writeError,
  writeJson,
  writeLine,
} from "../format.js"
import type {
  EventCategoryBreakdownRecord,
  EventDetailRecord,
  EventRecord,
  EventStatus,
  TransactionType,
} from "../types.js"

const EVENT_CURRENCIES = ["PEN", "USD", "MXN"] as const
const EVENT_STATUSES = ["active", "archived"] as const
const DEFAULT_CURRENCY = "PEN"
const DEFAULT_COLOR = "#1d42d0"
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const EVENTS_HELP = `Usage:
  eskala-cash events <subcommand> [options]

Subcommands:
  list       List events with net spending and budget progress
  show       Show details and category breakdown for an event
  new        Create a new event
  update     Update an existing event
  archive    Archive an event
  unarchive  Reactivate an archived event
  delete     Delete an event (keeps transactions unlinked)

Common options:
  --json     Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash events new --name <name> [options]

Required:
  --name <text>               Event name (2-120 chars)

Optional:
  --budget <N>                Optional budget amount (> 0)
  --currency <PEN|USD|MXN>    Budget currency (defaults to PEN)
  --start <YYYY-MM-DD>        Start date
  --end <YYYY-MM-DD>          End date
  --color <hex>               Color hex (defaults to #1d42d0)
  -d, --description <text>    Notes or description
  --json                      Output created event as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash events update <name-or-id> [options]

Options:
  --name <text>               New name
  --budget <N|"">             New budget amount (use "" to clear)
  --currency <PEN|USD|MXN>    New currency
  --start <YYYY-MM-DD|"">     New start date (use "" to clear)
  --end <YYYY-MM-DD|"">       New end date (use "" to clear)
  --color <hex>               New color hex
  -d, --description <text>    New description (use "" to clear)
  --json                      Output updated event as JSON
`

function isEventCurrency(value: string): boolean {
  return (EVENT_CURRENCIES as readonly string[]).includes(value)
}

function isEventStatus(value: string): value is EventStatus {
  return (EVENT_STATUSES as readonly string[]).includes(value)
}

function joinField(join: unknown, field: string): string | null {
  if (!join) return null
  if (Array.isArray(join)) {
    return ((join[0] as Record<string, unknown>)?.[field] as string) ?? null
  }
  return ((join as Record<string, unknown>)[field] as string) ?? null
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

export async function resolveEventId(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  nameOrId: string,
  opts?: { activeOnly?: boolean },
): Promise<{ id: string; name: string }> {
  const trimmed = nameOrId.trim()
  const assertActive = (event: { id: string; name: string; status?: string }) => {
    if (opts?.activeOnly && event.status === "archived") {
      throw new Error(
        `Event "${event.name}" is archived. Run: eskala-cash events unarchive "${event.name}"`,
      )
    }
    return { id: event.id, name: event.name }
  }

  if (UUID_REGEX.test(trimmed)) {
    const { data, error } = await supabase
      .from("events")
      .select("id, name, status")
      .eq("user_id", userId)
      .eq("id", trimmed)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (data) return assertActive(data)
  }

  const { data, error } = await supabase
    .from("events")
    .select("id, name, status")
    .eq("user_id", userId)

  if (error) throw new Error(error.message)
  const list = data ?? []
  const normalized = normalizeText(trimmed)

  const exact = list.find((e) => normalizeText(e.name) === normalized)
  if (exact) return assertActive(exact)

  const partial = list.filter((e) => normalizeText(e.name).includes(normalized))
  if (partial.length === 1) return assertActive(partial[0])
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous event "${nameOrId}". Matches: ${partial.map((e) => e.name).join(", ")}. Use the exact name or ID.`,
    )
  }

  throw new Error(
    `Event "${nameOrId}" not found. Run: eskala-cash events list --status all`,
  )
}

type RawEventRow = {
  id: string
  name: string
  description: string | null
  budget_amount: number | string | null
  currency: string
  color: string
  start_date: string | null
  end_date: string | null
  status: string
  created_at: string
}

type RawMovementRow = {
  event_id?: string | null
  type: TransactionType
  amount: number | string
  currency: string
  categories?: unknown
}

function summarizeEventRow(
  row: RawEventRow,
  movements: RawMovementRow[],
): EventDetailRecord {
  const budgetAmount =
    row.budget_amount !== null ? Number(row.budget_amount) : null
  const rawNet: Record<string, number> = {}
  const income: Record<string, number> = {}
  const refunds: Record<string, number> = {}
  const categoryMap = new Map<
    string,
    { categoryName: string; currency: string; amount: number; count: number }
  >()

  for (const mv of movements) {
    const amount = Number(mv.amount)
    if (mv.type === "income") {
      income[mv.currency] = (income[mv.currency] ?? 0) + amount
      continue
    }
    const delta = mv.type === "expense" ? amount : -amount
    rawNet[mv.currency] = (rawNet[mv.currency] ?? 0) + delta
    if (mv.type === "refund") {
      refunds[mv.currency] = (refunds[mv.currency] ?? 0) + amount
    }

    const categoryName = joinField(mv.categories, "name") ?? "Sin categoría"
    const key = `${mv.currency}:${categoryName}`
    const existing = categoryMap.get(key) ?? {
      categoryName,
      currency: mv.currency,
      amount: 0,
      count: 0,
    }
    existing.amount += delta
    existing.count += 1
    categoryMap.set(key, existing)
  }

  const expenses: Record<string, number> = {}
  for (const [currency, value] of Object.entries(rawNet)) {
    expenses[currency] = Math.max(0, Math.round(value * 100) / 100)
  }

  const positiveCategories = Array.from(categoryMap.values()).filter(
    (entry) => entry.amount > 0,
  )
  const currencyTotals = new Map<string, number>()
  for (const entry of positiveCategories) {
    currencyTotals.set(
      entry.currency,
      (currencyTotals.get(entry.currency) ?? 0) + entry.amount,
    )
  }

  const categories: EventCategoryBreakdownRecord[] = positiveCategories
    .map((entry) => {
      const total = currencyTotals.get(entry.currency) ?? 0
      return {
        categoryName: entry.categoryName,
        currency: entry.currency,
        amount: Math.round(entry.amount * 100) / 100,
        transactionCount: entry.count,
        share: total > 0 ? Math.round((entry.amount / total) * 100) : 0,
      }
    })
    .sort((a, b) => {
      if (a.currency !== b.currency) return a.currency.localeCompare(b.currency)
      return b.amount - a.amount
    })

  const budgetSpent = expenses[row.currency] ?? 0
  const budgetRemaining =
    budgetAmount !== null
      ? Math.round((budgetAmount - budgetSpent) * 100) / 100
      : null
  const budgetProgress =
    budgetAmount !== null && budgetAmount > 0
      ? Math.round((budgetSpent / budgetAmount) * 100)
      : null

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    budgetAmount,
    currency: row.currency,
    color: row.color,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status as EventStatus,
    transactionCount: movements.length,
    expenses,
    income,
    refunds,
    budgetSpent,
    budgetRemaining,
    budgetProgress,
    categories,
    createdAt: row.created_at,
  }
}

function getPositionalArg(args: string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg.startsWith("-")) {
      if (arg !== "--json" && arg !== "--yes" && arg !== "-h" && arg !== "--help") {
        i++
      }
      continue
    }
    return arg
  }
  return undefined
}

export async function runEvents(args: string[]): Promise<void> {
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
    case "archive":
      await runSetStatus(rest, "archived")
      return
    case "unarchive":
      await runSetStatus(rest, "active")
      return
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${EVENTS_HELP}\n`)
      return
  }
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const statusFilter = getFlagValue(args, "--status") ?? "active"

  if (statusFilter !== "all" && !isEventStatus(statusFilter)) {
    writeError("--status must be 'active', 'archived', or 'all'")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()

  let query = supabase
    .from("events")
    .select(
      "id, name, description, budget_amount, currency, color, start_date, end_date, status, created_at",
    )
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter)
  }

  const [{ data: eventsData, error: eventsError }, { data: txData, error: txError }] =
    await Promise.all([
      query,
      supabase
        .from("transactions")
        .select("event_id, type, amount, currency")
        .not("event_id", "is", null),
    ])

  if (eventsError) throw new Error(eventsError.message)
  if (txError) throw new Error(txError.message)

  const byEvent = new Map<string, RawMovementRow[]>()
  for (const row of (txData ?? []) as RawMovementRow[]) {
    if (!row.event_id) continue
    const list = byEvent.get(row.event_id) ?? []
    list.push(row)
    byEvent.set(row.event_id, list)
  }

  const events: EventRecord[] = ((eventsData ?? []) as RawEventRow[]).map(
    (row) => {
      const detail = summarizeEventRow(row, byEvent.get(row.id) ?? [])
      return {
        id: detail.id,
        name: detail.name,
        description: detail.description,
        budgetAmount: detail.budgetAmount,
        currency: detail.currency,
        color: detail.color,
        startDate: detail.startDate,
        endDate: detail.endDate,
        status: detail.status,
        transactionCount: detail.transactionCount,
        expenses: detail.expenses,
        budgetSpent: detail.budgetSpent,
        budgetRemaining: detail.budgetRemaining,
        budgetProgress: detail.budgetProgress,
        createdAt: detail.createdAt,
      }
    },
  )

  if (json) {
    writeJson(events)
    return
  }

  if (events.length === 0) {
    writeLine("No events found.")
    return
  }

  for (const ev of events) {
    const spentText =
      Object.keys(ev.expenses).length > 0
        ? Object.entries(ev.expenses)
            .map(([cur, amt]) => formatCurrency(amt, cur))
            .join(" · ")
        : formatCurrency(0, ev.currency)
    const budgetText =
      ev.budgetAmount !== null && ev.budgetProgress !== null
        ? ` / ${formatCurrency(ev.budgetAmount, ev.currency)} (${ev.budgetProgress}%)`
        : ""
    const tag = ev.status === "archived" ? " [archived]" : ""
    writeLine(
      `${ev.id.slice(0, 8)}  ${ev.name.padEnd(24)}  ${spentText}${budgetText}  (${ev.transactionCount} mov)${tag}`,
    )
  }
  writeLine(`\n${events.length} event(s)`)
}

async function runShow(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError("Event name or ID required: eskala-cash events show <name-or-id>")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const resolved = await resolveEventId(supabase, session.userId, target)

  const [{ data: eventRow, error: evError }, { data: txRows, error: txError }] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, name, description, budget_amount, currency, color, start_date, end_date, status, created_at",
        )
        .eq("id", resolved.id)
        .single(),
      supabase
        .from("transactions")
        .select("type, amount, currency, categories(name)")
        .eq("event_id", resolved.id),
    ])

  if (evError) throw new Error(evError.message)
  if (txError) throw new Error(txError.message)

  const detail = summarizeEventRow(
    eventRow as RawEventRow,
    (txRows ?? []) as RawMovementRow[],
  )

  if (json) {
    writeJson(detail)
    return
  }

  writeLine(`${detail.name} (${detail.status}) — ${detail.id}`)
  if (detail.startDate || detail.endDate) {
    writeLine(
      `  Dates: ${detail.startDate ? formatDate(detail.startDate) : "—"} → ${detail.endDate ? formatDate(detail.endDate) : "—"}`,
    )
  }
  const spentText =
    Object.keys(detail.expenses).length > 0
      ? Object.entries(detail.expenses)
          .map(([cur, amt]) => formatCurrency(amt, cur))
          .join(" · ")
      : formatCurrency(0, detail.currency)
  writeLine(`  Net spent: ${spentText} (${detail.transactionCount} movement(s))`)
  if (detail.budgetAmount !== null && detail.budgetRemaining !== null) {
    writeLine(
      `  Budget: ${formatCurrency(detail.budgetAmount, detail.currency)} (${detail.budgetProgress}% used, ${detail.budgetRemaining >= 0 ? `${formatCurrency(detail.budgetRemaining, detail.currency)} left` : `over by ${formatCurrency(Math.abs(detail.budgetRemaining), detail.currency)}`})`,
    )
  }
  if (detail.categories.length > 0) {
    writeLine("\n  Category breakdown:")
    for (const cat of detail.categories) {
      writeLine(
        `    ${cat.categoryName.padEnd(20)} ${formatCurrency(cat.amount, cat.currency).padStart(12)}  (${cat.share}%, ${cat.transactionCount} mov)`,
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
  const name = getFlagValue(args, "--name")?.trim()
  const budgetStr = getFlagValue(args, "--budget")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY
  const startDate = getFlagValue(args, "--start")
  const endDate = getFlagValue(args, "--end")
  const color = getFlagValue(args, "--color") ?? DEFAULT_COLOR
  const description =
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")

  if (!name || name.length < 2) {
    writeError("--name is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  if (!isEventCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  let budgetAmount: number | null = null
  if (budgetStr !== undefined) {
    budgetAmount = Number(budgetStr)
    if (!Number.isFinite(budgetAmount) || budgetAmount <= 0) {
      writeError("--budget must be a positive number")
      process.exitCode = 1
      return
    }
  }

  if (startDate && endDate && endDate < startDate) {
    writeError("--end must be on or after --start")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  const { data, error } = await supabase
    .from("events")
    .insert({
      user_id: session.userId,
      name,
      description: description || null,
      budget_amount: budgetAmount,
      currency,
      color,
      start_date: startDate || null,
      end_date: endDate || null,
    })
    .select(
      "id, name, description, budget_amount, currency, color, start_date, end_date, status, created_at",
    )
    .single()

  if (error) throw new Error(error.message)

  const detail = summarizeEventRow(data as RawEventRow, [])
  if (json) {
    writeJson(detail)
  } else {
    writeLine(`Event created: ${detail.id}`)
    writeLine(
      `  ${detail.name}${detail.budgetAmount !== null ? ` — budget ${formatCurrency(detail.budgetAmount, detail.currency)}` : ""}`,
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
    writeError("Event name or ID required: eskala-cash events update <name-or-id>")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const resolved = await resolveEventId(supabase, session.userId, target)

  const { data: existing, error: fetchError } = await supabase
    .from("events")
    .select(
      "id, name, description, budget_amount, currency, color, start_date, end_date, status",
    )
    .eq("id", resolved.id)
    .single()

  if (fetchError || !existing) {
    writeError(`Event ${target} not found.`)
    process.exitCode = 1
    return
  }

  const name = getFlagValue(args, "--name")?.trim() ?? existing.name
  const currency = getFlagValue(args, "--currency") ?? existing.currency
  const color = getFlagValue(args, "--color") ?? existing.color
  const rawBudget = getFlagValue(args, "--budget")
  const rawStart = getFlagValue(args, "--start")
  const rawEnd = getFlagValue(args, "--end")
  const rawDesc =
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")

  if (!isEventCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  let budgetAmount: number | null =
    existing.budget_amount !== null ? Number(existing.budget_amount) : null
  if (rawBudget !== undefined) {
    if (rawBudget === "") {
      budgetAmount = null
    } else {
      const parsed = Number(rawBudget)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        writeError("--budget must be a positive number or empty string")
        process.exitCode = 1
        return
      }
      budgetAmount = parsed
    }
  }

  const startDate =
    rawStart !== undefined ? rawStart || null : existing.start_date
  const endDate = rawEnd !== undefined ? rawEnd || null : existing.end_date
  const description =
    rawDesc !== undefined ? rawDesc || null : existing.description

  if (startDate && endDate && endDate < startDate) {
    writeError("--end must be on or after --start")
    process.exitCode = 1
    return
  }

  const { error } = await supabase
    .from("events")
    .update({
      name,
      budget_amount: budgetAmount,
      currency,
      color,
      start_date: startDate,
      end_date: endDate,
      description,
    })
    .eq("id", resolved.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: resolved.id, updated: true })
  } else {
    writeLine(`Event ${resolved.name} updated.`)
  }
}

async function runSetStatus(args: string[], status: EventStatus): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      `Event name or ID required: eskala-cash events ${status === "archived" ? "archive" : "unarchive"} <name-or-id>`,
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const resolved = await resolveEventId(supabase, session.userId, target)

  const { error } = await supabase
    .from("events")
    .update({ status })
    .eq("id", resolved.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: resolved.id, name: resolved.name, status })
  } else {
    writeLine(
      `Event "${resolved.name}" ${status === "archived" ? "archived" : "reactivated"}.`,
    )
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes")
  const target = getPositionalArg(args)
  if (!target) {
    writeError("Event name or ID required: eskala-cash events delete <name-or-id>")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const resolved = await resolveEventId(supabase, session.userId, target)

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete event "${resolved.name}"? Linked transactions will be kept.`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase.from("events").delete().eq("id", resolved.id)
  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: resolved.id, deleted: true })
  } else {
    writeLine(`Event "${resolved.name}" deleted.`)
  }
}
