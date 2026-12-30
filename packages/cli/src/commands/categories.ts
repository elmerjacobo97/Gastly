import { createAuthedClient } from "../supabase-client.js"
import {
  UUID_REGEX,
  getFlagValue,
  getPositionalArg,
  hasFlag,
  normalizeText,
  promptConfirm,
} from "../flags.js"
import { writeError, writeJson, writeLine } from "../format.js"
import type { CategoryRecord, CategoryType } from "../types.js"

const CATEGORY_TYPES = ["expense", "income"] as const

const CATEGORIES_HELP = `Usage:
  eskala-cash categories <subcommand> [options]

Subcommands:
  list      List categories (default)
  new       Create a new category
  update    Update an existing category
  delete    Delete a category

Common options:
  --json    Output as JSON
`

const NEW_HELP = `Usage:
  eskala-cash categories new --name <name> --type <expense|income> [options]

Required:
  --name <text>             Category name (min 2 chars)
  --type <expense|income>   Category type

Optional:
  --color <name|hex>        Color token (defaults to default)
  --icon <name>             Icon name (defaults to tag)
  -d, --description <text>  Short description (max 200 chars)
  --json                    Output created category as JSON
`

const UPDATE_HELP = `Usage:
  eskala-cash categories update <name-or-id> [options]

Options:
  --name <text>             New name
  --type <expense|income>   Disambiguate when same name exists for both types
  --color <name|hex>        New color token
  --icon <name>             New icon name
  -d, --description <text>  New description (use "" to clear)
  --json                    Output result as JSON
`

function isCategoryType(value: string): value is CategoryType {
  return (CATEGORY_TYPES as readonly string[]).includes(value)
}

type RawCategoryRow = {
  id: string
  name: string
  type: string
  color: string
  icon: string
  description: string | null
}

async function resolveCategoryRow(
  supabase: Awaited<ReturnType<typeof createAuthedClient>>["supabase"],
  userId: string,
  nameOrId: string,
  typeFilter?: CategoryType,
): Promise<RawCategoryRow> {
  const trimmed = nameOrId.trim()
  const selectCols = "id, name, type, color, icon, description"

  if (UUID_REGEX.test(trimmed)) {
    const { data, error } = await supabase
      .from("categories")
      .select(selectCols)
      .eq("user_id", userId)
      .eq("id", trimmed)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (data) return data as RawCategoryRow
  }

  let query = supabase
    .from("categories")
    .select(selectCols)
    .eq("user_id", userId)

  if (typeFilter) query = query.eq("type", typeFilter)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const list = (data ?? []) as RawCategoryRow[]
  const normalized = normalizeText(trimmed)
  const exact = list.filter((c) => normalizeText(c.name) === normalized)
  if (exact.length === 1) return exact[0]
  if (exact.length > 1) {
    throw new Error(
      `Category "${nameOrId}" exists for both expense and income. Pass --type expense or --type income, or use its ID.`,
    )
  }

  const partial = list.filter((c) => normalizeText(c.name).includes(normalized))
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) {
    throw new Error(
      `Ambiguous category "${nameOrId}". Matches: ${partial.map((c) => `${c.name} (${c.type})`).join(", ")}.`,
    )
  }

  throw new Error(
    `Category "${nameOrId}" not found. Run: eskala-cash categories list`,
  )
}

export async function runCategories(args: string[]): Promise<void> {
  const subcommand = args[0]
  const rest = args.slice(1)

  if (subcommand === undefined || subcommand.startsWith("-")) {
    await runList(args)
    return
  }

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
    case "delete":
      await runDelete(rest)
      return
    default:
      process.stdout.write(`${CATEGORIES_HELP}\n`)
      return
  }
}

async function runList(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${CATEGORIES_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const type = getFlagValue(args, "--type")

  if (type && !isCategoryType(type)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }

  const { supabase } = await createAuthedClient()

  let query = supabase
    .from("categories")
    .select("id, name, type, color, icon, description")
    .order("type", { ascending: true })
    .order("name", { ascending: true })

  if (type) query = query.eq("type", type)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const categories: CategoryRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type as CategoryType,
    color: row.color,
    icon: row.icon,
    description: row.description ?? null,
  }))

  if (json) {
    writeJson(categories)
  } else {
    if (categories.length === 0) {
      writeLine("No categories found.")
      return
    }
    let currentType: string | null = null
    for (const cat of categories) {
      if (cat.type !== currentType) {
        currentType = cat.type
        writeLine(`\n${cat.type === "expense" ? "Expenses" : "Income"}:`)
      }
      const desc = cat.description ? ` — ${cat.description}` : ""
      writeLine(`  ${cat.id.slice(0, 8)}  ${cat.icon} ${cat.name}${desc}`)
    }
    writeLine(`\n${categories.length} category(ies)`)
  }
}

async function runNew(args: string[]): Promise<void> {
  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    process.stdout.write(`${NEW_HELP}\n`)
    return
  }

  const json = hasFlag(args, "--json")
  const name = getFlagValue(args, "--name")?.trim()
  const type = getFlagValue(args, "--type")
  const color = getFlagValue(args, "--color") ?? "default"
  const icon = getFlagValue(args, "--icon") ?? "tag"
  const description = (
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")
  )?.trim()

  if (!name || name.length < 2) {
    writeError("--name is required (min 2 chars)")
    process.exitCode = 1
    return
  }
  if (!type || !isCategoryType(type)) {
    writeError("--type is required and must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }
  if (description && description.length > 200) {
    writeError("-d/--description must be 200 chars or less")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()

  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: session.userId,
      name,
      type,
      color,
      icon,
      description: description || null,
    })
    .select("id, name, type, color, icon, description")
    .single()

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Category "${name}" (${type}) already exists.`)
    }
    throw new Error(error.message)
  }

  const record: CategoryRecord = {
    id: data.id,
    name: data.name,
    type: data.type as CategoryType,
    color: data.color,
    icon: data.icon,
    description: data.description ?? null,
  }

  if (json) {
    writeJson(record)
  } else {
    writeLine(`Category created: ${record.id}`)
    writeLine(`  ${record.name} (${record.type})`)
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
      "Category name or ID required: eskala-cash categories update <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const rawType = getFlagValue(args, "--type")
  if (rawType && !isCategoryType(rawType)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveCategoryRow(
    supabase,
    session.userId,
    target,
    rawType as CategoryType | undefined,
  )

  const rawName = getFlagValue(args, "--name")
  const name = rawName !== undefined ? rawName.trim() : existing.name
  if (name.length < 2) {
    writeError("--name must be at least 2 chars")
    process.exitCode = 1
    return
  }

  const color = getFlagValue(args, "--color") ?? existing.color
  const icon = getFlagValue(args, "--icon") ?? existing.icon
  const rawDesc =
    getFlagValue(args, "-d") ?? getFlagValue(args, "--description")
  const description =
    rawDesc !== undefined
      ? rawDesc.trim() === ""
        ? null
        : rawDesc.trim()
      : existing.description

  if (description && description.length > 200) {
    writeError("-d/--description must be 200 chars or less")
    process.exitCode = 1
    return
  }

  const { error } = await supabase
    .from("categories")
    .update({ name, color, icon, description })
    .eq("id", existing.id)

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Category "${name}" (${existing.type}) already exists.`)
    }
    throw new Error(error.message)
  }

  if (json) {
    writeJson({ id: existing.id, updated: true })
  } else {
    writeLine(`Category "${name}" updated.`)
  }
}

async function runDelete(args: string[]): Promise<void> {
  const json = hasFlag(args, "--json")
  const yes = hasFlag(args, "--yes") || hasFlag(args, "-y")
  const target = getPositionalArg(args)
  if (!target) {
    writeError(
      "Category name or ID required: eskala-cash categories delete <name-or-id>",
    )
    process.exitCode = 1
    return
  }

  const rawType = getFlagValue(args, "--type")
  if (rawType && !isCategoryType(rawType)) {
    writeError("--type must be 'expense' or 'income'")
    process.exitCode = 1
    return
  }

  const { supabase, session } = await createAuthedClient()
  const existing = await resolveCategoryRow(
    supabase,
    session.userId,
    target,
    rawType as CategoryType | undefined,
  )

  if (!yes) {
    const confirmed = await promptConfirm(
      `Delete category "${existing.name}" (${existing.type})?`,
    )
    if (!confirmed) {
      writeLine("Cancelled.")
      return
    }
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", existing.id)

  if (error) throw new Error(error.message)

  if (json) {
    writeJson({ id: existing.id, deleted: true })
  } else {
    writeLine(`Category "${existing.name}" deleted.`)
  }
}
