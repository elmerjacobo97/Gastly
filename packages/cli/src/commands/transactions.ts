import { createAuthedClient } from "../supabase-client.js"
import { resolveEventId } from "./events.js"
import {
  DEFAULT_CURRENCY,
  UUID_REGEX,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isCurrency,
  isValidIsoDate,
  joinField,
  normalizeText,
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
  TransactionRecord,
  TransactionType,
} from "../types.js"

const TRANSACTION_TYPES = ["expense", "income", "refund"] as const

function isTransactionType(value: string): value is TransactionType {
  return (TRANSACTION_TYPES as readonly string[]).includes(value)
}

function categoryTypeForTransaction(type: TransactionType): CategoryType {
  return type === "income" ? "income" : "expense"
}

const TRANSACTIONS_HELP = `Usage:
  eskala-cash transactions <subcommand> [options]

Subcommands:
  new       Create a transaction (expense, income, or refund)
  list      List recent transactions
  show      Show full details of a transaction
  search    Search transactions by description
  update    Update an existing transaction
  delete    Delete a transaction

Common options:
  --json    Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash transactions new --type <expense|income|refund> --amount <N> -d <description> [options]

Required:
  --type <expense|income|refund>  Transaction type
  --amount <N>              Amount (must be > 0)
  -d, --description <text>  Description (min 2 chars)

Optional:
  --category <name>         Category name (must exist)
  --event <name-or-id>      Event name or ID (must exist)
  --currency <PEN|USD|MXN>  Currency (defaults to PEN)
  --date <YYYY-MM-DD>       Occurred on (defaults to today)
  --notes <text>            Additional notes
  --json                    Output created transaction as JSON
`

const LIST_HELP = `Usage:
  eskala-cash transactions list [options]

Options:
  --type <expense|income|refund>  Filter by type
  --month <YYYY-MM>         Filter by month
  --from <YYYY-MM-DD>       Filter start date (inclusive)
  --to <YYYY-MM-DD>         Filter end date (inclusive)
  --category <name>         Filter by category name
  --currency <PEN|USD|MXN>  Filter by currency
  --event <name-or-id>      Filter by event
  --limit <N>               Max rows (defaults to 50, max 500)
  --json                    Output as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash transactions update <id> [options]

Options:
  --type <expense|income|refund>  New type
  --amount <N>              New amount
  -d, --description <text>  New description
  --category <name>         New category name
  --event <name-or-id|"">   New event name or ID (use "" to unlink)
  --currency <PEN|USD|MXN>  New currency
  --date <YYYY-MM-DD>       New date
  --notes <text>            New notes (omit flag to keep, use "" to clear)
  --json                    Output updated transaction as JSON
`

const DELETE_HELP = `Usage:
  eskala-cash transactions delete <id> [--yes]

Options:
  --yes     Skip confirmation prompt
  --json    Output result as JSON
`

export async function runTransactions(args: string[]): Promise<void> {
  const subcommand = args[0]
  const rest = args.slice(1)

  switch (subcommand) {
    case "new":
      await runNew(rest)
      return
    case "list":
      await runList(rest)
      return
    case "show":
      await runShow(rest)
      return
    case "search":
      await runSearch(rest)
      return
    case "update":
      await runUpdate(rest)
      return
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${TRANSACTIONS_HELP}\n`)
      return
  }
}

async function resolveCategoryId(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  categoryName: string,
  type?: TransactionType,
): Promise<string> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", userId)
    .ilike("name", categoryName)

  if (error) throw new Error(error.message)

  const rows = (data ?? []) as { id: string; name: string; type?: string }[]
  if (rows.length === 0) {
    throw new Error(
      `Category "${categoryName}" not found. Available categories:\n` +
        "Run: eskala-cash categories list",
    )
  }

  const expectedType = type ? categoryTypeForTransaction(type) : undefined
  const typedMatches =
    expectedType !== undefined
      ? rows.filter((c) => !c.type || c.type === expectedType)
      : rows
  const pool = typedMatches.length > 0 ? typedMatches : rows

  const exact = pool.find(
    (c) => normalizeText(c.name) === normalizeText(categoryName),
  )
  if (exact) return exact.id

  if (pool.length === 1) return pool[0].id

  throw new Error(
    `Ambiguous category "${categoryName}". Matches: ${pool.map((c) => c.name).join(", ")}. ` +
      "Use the exact name.",
  )
}

async function resolveTransactionId(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  idOrPrefix: string,
): Promise<string> {
  const trimmed = idOrPrefix.trim()
  if (UUID_REGEX.test(trimmed)) return trimmed

  if (/^[0-9a-f-]{4,}$/i.test(trimmed)) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, description, occurred_on")
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500)

    if (error) throw new Error(error.message)
    const matches = (data ?? []).filter((row) =>
      row.id.toLowerCase().startsWith(trimmed.toLowerCase()),
    )
    if (matches.length === 1) return matches[0].id
    if (matches.length > 1) {
      throw new Error(
        `Ambiguous transaction ID "${idOrPrefix}". Matches: ${matches.map((m) => `${m.id.slice(0, 8)} (${m.description})`).join(", ")}. Provide a longer ID.`,
      )
    }
  }

  return trimmed
}

async function runNew(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${NEW_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const type = getFlagValue(args, "--type")
  const amountStr = getFlagValue(args, "--amount")
  const description =
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")
  const categoryName = getFlagValue(args, "--category")
  const eventQuery = getFlagValue(args, "--event")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY
  const date = getFlagValue(args, "--date") ?? todayString()
  const notes = getFlagValue(args, "--notes")

  if (!type || !isTransactionType(type)) {
    writeError("--type must be 'expense', 'income', or 'refund'")
    process.exitCode = 1
    return
  }
  if (!amountStr) {
    writeError("--amount is required and must be > 0")
    process.exitCode = 1
    return
  }
  const amount = Number(amountStr)
  if (isNaN(amount) || amount <= 0) {
    writeError("--amount must be a positive number")
    process.exitCode = 1
    return
  }
  if (!description || description.length < 2) {
    writeError("-d/--description is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }
  if (!isValidIsoDate(date)) {
    writeError("--date must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  let categoryId: string | null = null
  if (categoryName) {
    categoryId = await resolveCategoryId(
      supabase,
      session.userId,
      categoryName,
      type,
    )
  } else {
    const { data: defaultCat } = await supabase
      .from("categories")
      .select("id")
      .eq("user_id", session.userId)
      .eq("type", categoryTypeForTransaction(type))
      .limit(1)
      .single()
    categoryId = defaultCat?.id ?? null
  }

  let eventId: string | null = null
  if (eventQuery) {
    const resolvedEvent = await resolveEventId(
      supabase,
      session.userId,
      eventQuery,
      { activeOnly: true },
    )
    eventId = resolvedEvent.id
  }

  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: session.userId,
      category_id: categoryId,
      event_id: eventId,
      type,
      amount,
      currency,
      description,
      occurred_on: date,
      notes: notes || null,
      payment_method: "cash",
    })
    .select(
      "id, type, amount, currency, description, occurred_on, notes, categories(name), events(id, name)",
    )
    .single()

  if (error) throw new Error(error.message)

  const record: TransactionRecord = {
    id: data.id,
    type: data.type as TransactionType,
    amount: Number(data.amount),
    currency: data.currency,
    description: data.description,
    occurredOn: data.occurred_on,
    notes: data.notes,
    categoryName: joinField(data.categories, "name"),
    categoryType: null,
    eventId: joinField(data.events, "id"),
    eventName: joinField(data.events, "name"),
    paymentMethod: "cash",
    createdAt: "",
  }

  if (json) {
    writeJson(record)
  } else {
    writeLine(`Transaction created: ${record.id}`)
    writeLine(
      `  ${record.type === "expense" ? "-" : "+"}${formatCurrency(record.amount, record.currency)} ` +
        `"${record.description}" on ${formatDate(record.occurredOn)}` +
        (record.categoryName ? ` [${record.categoryName}]` : "") +
        (record.eventName ? ` {${record.eventName}}` : ""),
    )
  }
}

async function runList(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${LIST_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const type = getFlagValue(args, "--type")
  const month = getFlagValue(args, "--month")
  const from = getFlagValue(args, "--from")
  const to = getFlagValue(args, "--to")
  const categoryName = getFlagValue(args, "--category")
  const currency = getFlagValue(args, "--currency")
  const eventQuery = getFlagValue(args, "--event")
  const limitStr = getFlagValue(args, "--limit")
  const limit = limitStr ? Math.min(Number(limitStr), 500) : 50

  if (type && !isTransactionType(type)) {
    writeError("--type must be 'expense', 'income', or 'refund'")
    process.exitCode = 1
    return
  }
  if (currency && !isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }
  if (from && !isValidIsoDate(from)) {
    writeError("--from must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }
  if (to && !isValidIsoDate(to)) {
    writeError("--to must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  let eventIdFilter: string | null = null
  if (eventQuery) {
    const resolvedEvent = await resolveEventId(
      supabase,
      session.userId,
      eventQuery,
    )
    eventIdFilter = resolvedEvent.id
  }

  let categoryIdFilter: string | null = null
  if (categoryName) {
    categoryIdFilter = await resolveCategoryId(
      supabase,
      session.userId,
      categoryName,
      type as TransactionType | undefined,
    )
  }

  let query = supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, description, occurred_on, notes, payment_method, categories(name, type), events(id, name), created_at",
    )
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit)

  if (type) query = query.eq("type", type)
  if (currency) query = query.eq("currency", currency)
  if (categoryIdFilter) query = query.eq("category_id", categoryIdFilter)
  if (eventIdFilter) query = query.eq("event_id", eventIdFilter)

  if (month) {
    const match = month.match(/^(\d{4})-(\d{2})$/)
    if (match) {
      const year = Number(match[1])
      const mo = Number(match[2])
      const start = `${year}-${String(mo).padStart(2, "0")}-01`
      const lastDay = new Date(year, mo, 0).getDate()
      const end = `${year}-${String(mo).padStart(2, "0")}-${lastDay}`
      query = query.gte("occurred_on", start).lte("occurred_on", end)
    }
  } else {
    if (from) query = query.gte("occurred_on", from)
    if (to) query = query.lte("occurred_on", to)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const transactions: TransactionRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    type: row.type as TransactionType,
    amount: Number(row.amount),
    currency: row.currency,
    description: row.description,
    occurredOn: row.occurred_on,
    notes: row.notes,
    categoryName: joinField(row.categories, "name"),
    categoryType: joinField(row.categories, "type") as CategoryType | null,
    eventId: joinField(row.events, "id"),
    eventName: joinField(row.events, "name"),
    paymentMethod: row.payment_method ?? "cash",
    createdAt: row.created_at,
  }))

  if (json) {
    writeJson(transactions)
  } else {
    if (transactions.length === 0) {
      writeLine("No transactions found.")
      return
    }
    for (const tx of transactions) {
      const sign = tx.type === "expense" ? "-" : "+"
      writeLine(
        `${tx.id.slice(0, 8)}  ${sign}${formatCurrency(tx.amount, tx.currency).padStart(12)}  ` +
          `${formatDate(tx.occurredOn)}  ${tx.description}` +
          (tx.categoryName ? ` [${tx.categoryName}]` : "") +
          (tx.eventName ? ` {${tx.eventName}}` : ""),
      )
    }
    writeLine(`\n${transactions.length} transaction(s)`)
  }
}

async function runShow(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const idArg = getPositionalArg(args)
  if (!idArg) {
    writeError("Transaction ID required: eskala-cash transactions show <id>")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()
  const id = await resolveTransactionId(supabase, idArg)

  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, description, occurred_on, notes, payment_method, categories(name, type), events(id, name), created_at",
    )
    .eq("id", id)
    .single()

  if (error || !data) {
    writeError(`Transaction ${idArg} not found.`)
    process.exitCode = 1
    return
  }

  const record: TransactionRecord = {
    id: data.id,
    type: data.type as TransactionType,
    amount: Number(data.amount),
    currency: data.currency,
    description: data.description,
    occurredOn: data.occurred_on,
    notes: data.notes,
    categoryName: joinField(data.categories, "name"),
    categoryType: joinField(data.categories, "type") as CategoryType | null,
    eventId: joinField(data.events, "id"),
    eventName: joinField(data.events, "name"),
    paymentMethod: data.payment_method ?? "cash",
    createdAt: data.created_at,
  }

  if (json) {
    writeJson(record)
    return
  }

  const sign = record.type === "expense" ? "-" : "+"
  writeLine(`${record.description} (${record.type}) — ${record.id}`)
  writeLine(`  Amount: ${sign}${formatCurrency(record.amount, record.currency)}`)
  writeLine(`  Date:   ${formatDate(record.occurredOn)}`)
  if (record.categoryName) writeLine(`  Category: ${record.categoryName}`)
  if (record.eventName) writeLine(`  Event:    ${record.eventName}`)
  if (record.notes) writeLine(`  Notes:    ${record.notes}`)
}

async function runSearch(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const query = getPositionalArg(args)
  if (!query) {
    writeError("Provide a search term: eskala-cash transactions search <text>")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, description, occurred_on, notes, categories(name, type), events(id, name)",
    )
    .ilike("description", `%${query}%`)
    .order("occurred_on", { ascending: false })
    .limit(50)

  if (error) throw new Error(error.message)

  const transactions: TransactionRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    type: row.type as TransactionType,
    amount: Number(row.amount),
    currency: row.currency,
    description: row.description,
    occurredOn: row.occurred_on,
    notes: row.notes,
    categoryName: joinField(row.categories, "name"),
    categoryType: joinField(row.categories, "type") as CategoryType | null,
    eventId: joinField(row.events, "id"),
    eventName: joinField(row.events, "name"),
    paymentMethod: "cash",
    createdAt: "",
  }))

  if (json) {
    writeJson(transactions)
  } else {
    if (transactions.length === 0) {
      writeLine(`No transactions matching "${query}".`)
      return
    }
    for (const tx of transactions) {
      const sign = tx.type === "expense" ? "-" : "+"
      writeLine(
        `${tx.id.slice(0, 8)}  ${sign}${formatCurrency(tx.amount, tx.currency).padStart(12)}  ` +
          `${formatDate(tx.occurredOn)}  ${tx.description}` +
          (tx.categoryName ? ` [${tx.categoryName}]` : "") +
          (tx.eventName ? ` {${tx.eventName}}` : ""),
      )
    }
    writeLine(`\n${transactions.length} match(es)`)
  }
}

async function runUpdate(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${UPDATE_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const idArg = getPositionalArg(args)
  if (!idArg) {
    writeError("Transaction ID required: eskala-cash transactions update <id>")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const id = await resolveTransactionId(supabase, idArg)

  const { data: existing, error: fetchError } = await supabase
    .from("transactions")
    .select(
      "id, type, amount, currency, description, occurred_on, notes, category_id, event_id",
    )
    .eq("id", id)
    .single()

  if (fetchError || !existing) {
    writeError(`Transaction ${idArg} not found.`)
    process.exitCode = 1
    return
  }

  const rawType = getFlagValue(args, "--type")
  if (rawType !== undefined && !isTransactionType(rawType)) {
    writeError("--type must be 'expense', 'income', or 'refund'")
    process.exitCode = 1
    return
  }
  const type: TransactionType =
    rawType !== undefined ? rawType : (existing.type as TransactionType)
  const amountStr = getFlagValue(args, "--amount")
  const amount = amountStr ? Number(amountStr) : Number(existing.amount)
  const currency =
    getFlagValue(args, "--currency") ?? existing.currency ?? DEFAULT_CURRENCY
  const description =
    getFlagValue(args, "-d") ??
    getFlagValue(args, "--description") ??
    existing.description
  const date = getFlagValue(args, "--date") ?? existing.occurred_on
  const notes = getFlagValue(args, "--notes") ?? existing.notes
  const categoryName = getFlagValue(args, "--category")
  const eventQuery = getFlagValue(args, "--event")

  if (amountStr && (isNaN(amount) || amount <= 0)) {
    writeError("--amount must be a positive number")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }
  if (!isValidIsoDate(date)) {
    writeError("--date must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  let categoryId = existing.category_id
  if (categoryName) {
    categoryId = await resolveCategoryId(
      supabase,
      session.userId,
      categoryName,
      type,
    )
  }

  let eventId: string | null = existing.event_id ?? null
  if (eventQuery !== undefined) {
    if (eventQuery === "") {
      eventId = null
    } else {
      const resolvedEvent = await resolveEventId(
        supabase,
        session.userId,
        eventQuery,
        { activeOnly: true },
      )
      eventId = resolvedEvent.id
    }
  }

  const { error: updateError } = await supabase
    .from("transactions")
    .update({
      type,
      amount,
      currency,
      description,
      occurred_on: date,
      notes: notes === "" ? null : notes,
      category_id: categoryId,
      event_id: eventId,
    })
    .eq("id", id)

  if (updateError) throw new Error(updateError.message)

  if (json) {
    writeJson({ id, updated: true })
  } else {
    writeLine(`Transaction ${id} updated.`)
  }
}

async function runDelete(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${DELETE_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const idArg = getPositionalArg(args)
  if (!idArg) {
    writeError("Transaction ID required: eskala-cash transactions delete <id>")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()
  const id = await resolveTransactionId(supabase, idArg)

  if (!yes) {
    const confirmed = await promptConfirm(`Delete transaction ${id}?`)
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase.from("transactions").delete().eq("id", id)
  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id, deleted: true })
  } else {
    writeLine(`Transaction ${id} deleted.`)
  }
}
