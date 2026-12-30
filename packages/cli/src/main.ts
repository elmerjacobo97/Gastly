import { migrateLegacyConfig } from "./config.js"
import { runInit } from "./commands/init.js"
import { runLogin } from "./commands/login.js"
import { runLogout } from "./commands/logout.js"
import { runWhoami } from "./commands/whoami.js"
import { runTransactions } from "./commands/transactions.js"
import { runCategories } from "./commands/categories.js"
import { runEvents } from "./commands/events.js"
import { runBudget } from "./commands/budget.js"
import { runDebts } from "./commands/debts.js"
import { getCliVersion } from "./version.js"
import { writeError } from "./format.js"

const HELP = `eskala-cash — Eskala Cash Personal Finance CLI

Usage:
  eskala-cash <command> [options]

Commands:
  init          Configure Supabase connection (url + publishable key)
  login         Sign in with email/password
  logout        Sign out and clear local session
  whoami        Show the authenticated user
  transactions  Manage transactions (new|list|search|update|delete)
  events        Manage events (list|show|new|update|archive|unarchive|delete)
  categories    List categories
  budget        Show budget vs spending for the month
  debts         Show all debts: loans, installments, custody, recurring

Options:
  -h, --help       Show help for any command
  -v, --version    Show CLI version
  --json           Output as JSON (most commands)

Examples:
  eskala-cash init --from-env .env.local
  eskala-cash login --email user@example.com --password secret
  eskala-cash transactions new --type expense --amount 100 -d "Groceries"
  eskala-cash transactions list --month 2026-09
  eskala-cash debts --json
`

async function main(argv: string[]): Promise<void> {
  let args = argv.slice(2)
  if (args[0] === "--") args = args.slice(1)

  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    process.stdout.write(`${HELP}\n`)
    return
  }

  if (args[0] === "--version" || args[0] === "-v") {
    process.stdout.write(`${await getCliVersion()}\n`)
    return
  }

  const [command, ...rest] = args

  try {
    await migrateLegacyConfig()
    switch (command) {
      case "init":
        await runInit(rest)
        return
      case "login":
        await runLogin(rest)
        return
      case "logout":
        await runLogout()
        return
      case "whoami":
        await runWhoami(rest)
        return
      case "transactions":
        await runTransactions(rest)
        return
      case "events":
        await runEvents(rest)
        return
      case "categories":
        await runCategories(rest)
        return
      case "budget":
        await runBudget(rest)
        return
      case "debts":
        await runDebts(rest)
        return
      default:
        writeError(`Unknown command: ${command}\n\n${HELP}`)
        process.exitCode = 1
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    writeError(message)
    process.exitCode = 1
  }
}

main(process.argv)
