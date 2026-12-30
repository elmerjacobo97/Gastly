import { createAuthedClient } from "../supabase-client.js"
import {
  UUID_REGEX,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isValidIsoDate,
  normalizeText,
  promptConfirm,
  round2,
} from "../flags.js"
import {
  formatCurrency,
  formatDate,
  writeError,
  writeJson,
  writeLine,
} from "../format.js"
import type { SavingsGoalRecord } from "../types.js"

const DEFAULT_GOAL_COLOR = "#3f607d"

const SAVINGS_HELP = `Usage:
  eskala-cash savings <subcommand> [options]

Subcommands:
  list        List savings goals and progress
  show        Show details for a savings goal
  new         Create a new savings goal
  update      Update an existing savings goal
  contribute  Add a contribution amount to a savings goal
  delete      Delete a savings goal

Common options:
  --json      Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash savings new --name <name> --target <N> [options]

Required:
  --name <text>               Goal name (min 2 chars)
  --target <N>                Target amount (> 0)

Optional:
  --target-date <YYYY-MM-DD>  Optional target date
  --color <hex>               Color hex (defaults to #3f607d)
  --notes <text>              Optional notes
  --json                      Output created goal as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash savings update <name-or-id> [options]

Options:
  --name <text>               New name
  --target <N>                New target amount
  --target-date <YYYY-MM-DD|"">  New target date (use "" to clear)
  --color <hex>               New color hex
  --notes <text|"">           New notes (use "" to clear)
  --json                      Output result as JSON
`

type RawGoalRow = {
  id: string
  name: string
  target_amount: number | string
  current_amount: number | string
  target_date: string | null
  color: string
  notes: string | null
  created_at: string
}

function mapGoal(row: RawGoalRow): SavingsGoalRecord {
  const targetAmount = Number(row.target_amount)
  const currentAmount = Number(row.current_amount)
  const remainingAmount = Math.max(0, round2(targetAmount - currentAmount))
  const progress =
    targetAmount > 0 ? Math.round((currentAmount / targetAmount) * 100) : 0
  return {
    id: row.id,
    name: row.name,
    targetAmount,
    currentAmount,
    remainingAmount,
    progress,
    targetDate: row.target_date,
    color: row.color,
    notes: row.notes,
    createdAt: row.created_at,
  }
}

async function resolveGoalRow(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  nameOrId: string,
): Promise<RawGoalRow> {
  const trimmed = nameOrId.trim()
  const selectCols =
    "id, name, target_amount, current_amount, target_date, color, notes, created_at"

  if (UUID_REGEX.test(trimmed)) {
    const { data, error } = await supabase
      .from("savings_goals")
      .select(selectCols)
      .eq("user_id", userId)
      .eq("id", trimmed)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (data) return data as RawGoalRow
  }

  const { data, error } = await supabase
    .from("savings_goals")
    .select(selectCols)
    .eq("user_id", userId)

  if (error) throw new Error(error.message)
  const list = (data ?? []) as RawGoalRow[]

  if (/^[0-9a-f]{4,}$/i.test(trimmed)) {
    const prefixMatches = list.filter((g) =>
      g.id.toLowerCase().startsWith(trimmed.toLowerCase()),
    )
    if (prefixMatches.length === 1) return prefixMatches[0]
  }

  const normalized = normalizeText(trimmed)
  const exact = list.find((g) => normalizeText(g.name) === normalized)
  if (exact) return exact

  const partial = list.filter((g) => normalizeText(g.name).includes(normalized))
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous savings goal "${nameOrId}". Matches: ${partial.map((g) => g.name).join(", ")}.`,
    )
  }

  throw new Error(
    `Savings goal "${nameOrId}" not found. Run: eskala-cash savings list`,
  )
}

export async function runSavings(args: string[]): Promise<void> {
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
    case "contribute":
      await runContribute(rest)
      return
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${SAVINGS_HELP}\n`)
      return
  }
}

async function runList(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const { supabase } = await createAuthedClient()

  const { data, error } = await supabase
    .from("savings_goals")
    .select(
      "id, name, target_amount, current_amount, target_date, color, notes, created_at",
    )
    .order("created_at", { ascending: false })

  if (error) throw new Error(error.message)

  const goals = ((data ?? []) as RawGoalRow[]).map(mapGoal)

  if (json) {
    writeJson(goals)
    return
  }

  if (goals.length === 0) {
    writeLine("No savings goals found.")
    return
  }

  for (const g of goals) {
    const due = g.targetDate ? `  target ${formatDate(g.targetDate)}` : ""
    writeLine(
      `${g.id.slice(0, 8)}  ${g.name.padEnd(24)}  ${formatCurrency(g.currentAmount).padStart(12)} / ${formatCurrency(g.targetAmount).padStart(12)}  (${g.progress}%)${due}`,
    )
  }
  writeLine(`\n${goals.length} goal(s)`)
}

async function runShow(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Savings goal name or ID required: eskala-cash savings show <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const goal = mapGoal(await resolveGoalRow(supabase, session.userId, target))

  if (json) {
    writeJson(goal)
    return
  }

  writeLine(`${goal.name} — ${goal.id}`)
  writeLine(
    `  Saved:     ${formatCurrency(goal.currentAmount)} / ${formatCurrency(goal.targetAmount)} (${goal.progress}%)`,
  )
  writeLine(`  Remaining: ${formatCurrency(goal.remainingAmount)}`)
  if (goal.targetDate) writeLine(`  Target:    ${formatDate(goal.targetDate)}`)
  if (goal.notes) writeLine(`  Notes:     ${goal.notes}`)
}

async function runNew(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${NEW_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const name = getFlagValue(args, "--name")?.trim()
  const targetStr = getFlagValue(args, "--target")
  const targetDate = getFlagValue(args, "--target-date")
  const color = getFlagValue(args, "--color") ?? DEFAULT_GOAL_COLOR
  const notes = getFlagValue(args, "--notes")

  if (!name || name.length < 2) {
    writeError("--name is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  const targetAmount = Number(targetStr)
  if (!targetStr || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    writeError("--target is required and must be a positive number")
    process.exitCode = 1
    return
  }
  if (targetDate && !isValidIsoDate(targetDate)) {
    writeError("--target-date must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const { data, error } = await supabase
    .from("savings_goals")
    .insert({
      user_id: session.userId,
      name,
      target_amount: targetAmount,
      target_date: targetDate || null,
      color,
      notes: notes || null,
    })
    .select(
      "id, name, target_amount, current_amount, target_date, color, notes, created_at",
    )
    .single()

  if (error) throw new Error(error.message)

  const goal = mapGoal(data as RawGoalRow)
  if (json) {
    writeJson(goal)
  } else {
    writeLine(`Savings goal created: ${goal.id}`)
    writeLine(`  ${goal.name} — target ${formatCurrency(goal.targetAmount)}`)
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
      "Savings goal name or ID required: eskala-cash savings update <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveGoalRow(supabase, session.userId, target)

  const rawName = getFlagValue(args, "--name")
  const name = rawName !== undefined ? rawName.trim() : existing.name
  if (name.length < 2) {
    writeError("--name must be at least 2 chars")
    process.exitCode = 1
    return
  }

  const targetStr = getFlagValue(args, "--target")
  const targetAmount =
    targetStr !== undefined ? Number(targetStr) : Number(existing.target_amount)
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    writeError("--target must be a positive number")
    process.exitCode = 1
    return
  }

  const rawTargetDate = getFlagValue(args, "--target-date")
  const targetDate =
    rawTargetDate !== undefined
      ? rawTargetDate === ""
        ? null
        : rawTargetDate
      : existing.target_date
  if (targetDate && !isValidIsoDate(targetDate)) {
    writeError("--target-date must be a valid YYYY-MM-DD date")
    process.exitCode = 1
    return
  }

  const color = getFlagValue(args, "--color") ?? existing.color
  const rawNotes = getFlagValue(args, "--notes")
  const notes =
    rawNotes !== undefined ? (rawNotes === "" ? null : rawNotes) : existing.notes

  const { error } = await supabase
    .from("savings_goals")
    .update({
      name,
      target_amount: targetAmount,
      target_date: targetDate,
      color,
      notes,
    })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, updated: true })
  } else {
    writeLine(`Savings goal "${name}" updated.`)
  }
}

async function runContribute(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const target = getPositionalArg(args)
  const amountStr = getFlagValue(args, "--amount")

  if (!target) {
    writeError(
      "Savings goal name or ID required: eskala-cash savings contribute <name-or-id> --amount <N>",
    )
    process.exitCode = 1
    return
  }
  const amount = Number(amountStr)
  if (!amountStr || !Number.isFinite(amount) || amount <= 0) {
    writeError("--amount is required and must be a positive number")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveGoalRow(supabase, session.userId, target)
  const newTotal = round2(Number(existing.current_amount) + amount)

  const { error } = await supabase
    .from("savings_goals")
    .update({ current_amount: newTotal })
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  const updated = mapGoal({ ...existing, current_amount: newTotal })

  if (json) {
    writeJson(updated)
  } else {
    writeLine(
      `Added ${formatCurrency(amount)} to "${updated.name}" → ${formatCurrency(updated.currentAmount)} / ${formatCurrency(updated.targetAmount)} (${updated.progress}%)`,
    )
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Savings goal name or ID required: eskala-cash savings delete <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveGoalRow(supabase, session.userId, target)

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete savings goal "${existing.name}"?`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, deleted: true })
  } else {
    writeLine(`Savings goal "${existing.name}" deleted.`)
  }
}
