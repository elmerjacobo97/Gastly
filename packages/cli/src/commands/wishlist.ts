import { createAuthedClient } from "../supabase-client.js"
import {
  DEFAULT_CURRENCY,
  UUID_REGEX,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isCurrency,
  normalizeText,
  promptConfirm,
} from "../flags.js"
import { formatCurrency, writeError, writeJson, writeLine } from "../format.js"
import type {
  WishlistItemRecord,
  WishlistPriority,
  WishlistStatus,
} from "../types.js"

const PRIORITIES = ["low", "medium", "high"] as const
const STATUSES = ["pending", "purchased"] as const

const WISHLIST_HELP = `Usage:
  eskala-cash wishlist <subcommand> [options]

Subcommands:
  list      List wishlist items
  new       Add an item to your wishlist
  update    Update a wishlist item
  buy       Mark an item as purchased
  reopen    Mark a purchased item back as pending
  delete    Delete a wishlist item

Common options:
  --json    Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash wishlist new --name <name> --price <N> [options]

Required:
  --name <text>               Item name (min 2 chars)
  --price <N>                 Estimated price (> 0)

Optional:
  --currency <PEN|USD|MXN>    Currency (defaults to PEN)
  --priority <low|medium|high>  Priority (defaults to medium)
  --url <url>                 Product link
  --notes <text>              Optional notes
  --json                      Output created item as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash wishlist update <name-or-id> [options]

Options:
  --name <text>               New name
  --price <N>                 New estimated price
  --currency <PEN|USD|MXN>    New currency
  --priority <low|medium|high>  New priority
  --url <url|"">              New link (use "" to clear)
  --notes <text|"">           New notes (use "" to clear)
  --json                      Output result as JSON
`

function isPriority(value: string): value is WishlistPriority {
  return (PRIORITIES as readonly string[]).includes(value)
}

function isStatus(value: string): value is WishlistStatus {
  return (STATUSES as readonly string[]).includes(value)
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

type RawWishlistRow = {
  id: string
  name: string
  estimated_price: number | string
  currency: string
  priority: string
  status: string
  url: string | null
  notes: string | null
  created_at: string
}

function mapWishlistRow(row: RawWishlistRow): WishlistItemRecord {
  return {
    id: row.id,
    name: row.name,
    estimatedPrice: Number(row.estimated_price),
    currency: row.currency,
    priority: row.priority as WishlistPriority,
    status: row.status as WishlistStatus,
    url: row.url,
    notes: row.notes,
    createdAt: row.created_at,
  }
}

async function resolveWishlistRow(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  nameOrId: string,
): Promise<RawWishlistRow> {
  const trimmed = nameOrId.trim()
  const selectCols =
    "id, name, estimated_price, currency, priority, status, url, notes, created_at"

  if (UUID_REGEX.test(trimmed)) {
    const { data, error } = await supabase
      .from("wishlist_items")
      .select(selectCols)
      .eq("user_id", userId)
      .eq("id", trimmed)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (data) return data as RawWishlistRow
  }

  const { data, error } = await supabase
    .from("wishlist_items")
    .select(selectCols)
    .eq("user_id", userId)

  if (error) throw new Error(error.message)
  const list = (data ?? []) as RawWishlistRow[]

  if (/^[0-9a-f]{4,}$/i.test(trimmed)) {
    const prefixMatches = list.filter((i) =>
      i.id.toLowerCase().startsWith(trimmed.toLowerCase()),
    )
    if (prefixMatches.length === 1) return prefixMatches[0]
  }

  const normalized = normalizeText(trimmed)
  const exact = list.find((i) => normalizeText(i.name) === normalized)
  if (exact) return exact

  const partial = list.filter((i) => normalizeText(i.name).includes(normalized))
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous wishlist item "${nameOrId}". Matches: ${partial.map((i) => i.name).join(", ")}.`,
    )
  }

  throw new Error(
    `Wishlist item "${nameOrId}" not found. Run: eskala-cash wishlist list --status all`,
  )
}

export async function runWishlist(args: string[]): Promise<void> {
  const subcommand = args[0]
  const rest = args.slice(1)

  switch (subcommand) {
    case "list":
      await runList(rest)
      return
    case "new":
      await runNew(rest)
      return
    case "update":
      await runUpdate(rest)
      return
    case "buy":
      await runSetStatus(rest, "purchased")
      return
    case "reopen":
      await runSetStatus(rest, "pending")
      return
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${WISHLIST_HELP}\n`)
      return
  }
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const statusFilter = getFlagValue(args, "--status") ?? "pending"
  const priorityFilter = getFlagValue(args, "--priority")

  if (statusFilter !== "all" && !isStatus(statusFilter)) {
    writeError("--status must be 'pending', 'purchased', or 'all'")
    process.exitCode = 1
    return
  }
  if (priorityFilter && !isPriority(priorityFilter)) {
    writeError("--priority must be 'low', 'medium', or 'high'")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()

  let query = supabase
    .from("wishlist_items")
    .select(
      "id, name, estimated_price, currency, priority, status, url, notes, created_at",
    )
    .order("created_at", { ascending: false })

  if (statusFilter !== "all") query = query.eq("status", statusFilter)
  if (priorityFilter) query = query.eq("priority", priorityFilter)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const items = ((data ?? []) as RawWishlistRow[]).map(mapWishlistRow)

  if (json) {
    writeJson(items)
    return
  }

  if (items.length === 0) {
    writeLine("No wishlist items found.")
    return
  }

  for (const item of items) {
    const tag = item.status === "purchased" ? " [purchased]" : ""
    writeLine(
      `${item.id.slice(0, 8)}  [${item.priority.padEnd(6)}]  ${formatCurrency(item.estimatedPrice, item.currency).padStart(12)}  ${item.name}${tag}`,
    )
  }
  writeLine(`\n${items.length} item(s)`)
}

async function runNew(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${NEW_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const name = getFlagValue(args, "--name")?.trim()
  const priceStr = getFlagValue(args, "--price")
  const currency = getFlagValue(args, "--currency") ?? DEFAULT_CURRENCY
  const priority = getFlagValue(args, "--priority") ?? "medium"
  const url = getFlagValue(args, "--url")?.trim()
  const notes = getFlagValue(args, "--notes")?.trim()

  if (!name || name.length < 2) {
    writeError("--name is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  const estimatedPrice = Number(priceStr)
  if (!priceStr || !Number.isFinite(estimatedPrice) || estimatedPrice <= 0) {
    writeError("--price is required and must be a positive number")
    process.exitCode = 1
    return
  }
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }
  if (!isPriority(priority)) {
    writeError("--priority must be 'low', 'medium', or 'high'")
    process.exitCode = 1
    return
  }
  if (url && !isValidHttpUrl(url)) {
    writeError("--url must be a valid http(s) URL")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const { data, error } = await supabase
    .from("wishlist_items")
    .insert({
      user_id: session.userId,
      name,
      estimated_price: estimatedPrice,
      currency,
      priority,
      url: url || null,
      notes: notes || null,
    })
    .select(
      "id, name, estimated_price, currency, priority, status, url, notes, created_at",
    )
    .single()

  if (error) throw new Error(error.message)

  const item = mapWishlistRow(data as RawWishlistRow)
  if (json) {
    writeJson(item)
  } else {
    writeLine(`Wishlist item added: ${item.id}`)
    writeLine(
      `  ${item.name} — ${formatCurrency(item.estimatedPrice, item.currency)} [${item.priority}]`,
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
      "Wishlist item name or ID required: eskala-cash wishlist update <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveWishlistRow(supabase, session.userId, target)

  const rawName = getFlagValue(args, "--name")
  const name = rawName !== undefined ? rawName.trim() : existing.name
  if (name.length < 2) {
    writeError("--name must be at least 2 chars")
    process.exitCode = 1
    return
  }

  const priceStr = getFlagValue(args, "--price")
  const estimatedPrice =
    priceStr !== undefined ? Number(priceStr) : Number(existing.estimated_price)
  if (!Number.isFinite(estimatedPrice) || estimatedPrice <= 0) {
    writeError("--price must be a positive number")
    process.exitCode = 1
    return
  }

  const currency = getFlagValue(args, "--currency") ?? existing.currency
  if (!isCurrency(currency)) {
    writeError("--currency must be PEN, USD, or MXN")
    process.exitCode = 1
    return
  }

  const priority = getFlagValue(args, "--priority") ?? existing.priority
  if (!isPriority(priority)) {
    writeError("--priority must be 'low', 'medium', or 'high'")
    process.exitCode = 1
    return
  }

  const rawUrl = getFlagValue(args, "--url")
  const url =
    rawUrl !== undefined ? (rawUrl.trim() === "" ? null : rawUrl.trim()) : existing.url
  if (url && !isValidHttpUrl(url)) {
    writeError("--url must be a valid http(s) URL")
    process.exitCode = 1
    return
  }

  const rawNotes = getFlagValue(args, "--notes")
  const notes =
    rawNotes !== undefined
      ? rawNotes.trim() === ""
        ? null
        : rawNotes.trim()
      : existing.notes

  const { error } = await supabase
    .from("wishlist_items")
    .update({
      name,
      estimated_price: estimatedPrice,
      currency,
      priority,
      url,
      notes,
    })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, updated: true })
  } else {
    writeLine(`Wishlist item "${name}" updated.`)
  }
}

async function runSetStatus(
  args: string[],
  status: WishlistStatus,
): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      `Wishlist item name or ID required: eskala-cash wishlist ${status === "purchased" ? "buy" : "reopen"} <name-or-id>`,
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveWishlistRow(supabase, session.userId, target)

  const { error } = await supabase
    .from("wishlist_items")
    .update({ status })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, name: existing.name, status })
  } else {
    writeLine(`Wishlist item "${existing.name}" marked as ${status}.`)
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Wishlist item name or ID required: eskala-cash wishlist delete <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveWishlistRow(supabase, session.userId, target)

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete wishlist item "${existing.name}"?`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase
    .from("wishlist_items")
    .delete()
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, deleted: true })
  } else {
    writeLine(`Wishlist item "${existing.name}" deleted.`)
  }
}
