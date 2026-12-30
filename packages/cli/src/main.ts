import { migrateLegacyConfig } from "./config.js"
import { runInit } from "./commands/init.js"
import { runLogin } from "./commands/login.js"
import { runLogout } from "./commands/logout.js"
import { runWhoami } from "./commands/whoami.js"
import { runTransactions } from "./commands/transactions.js"
import { runRecurring } from "./commands/recurring.js"
import { runReports } from "./commands/reports.js"
import { runCategories } from "./commands/categories.js"
import { runEvents } from "./commands/events.js"
import { runBudget } from "./commands/budget.js"
import { runDebts } from "./commands/debts.js"
import { runSavings } from "./commands/savings.js"
import { runWishlist } from "./commands/wishlist.js"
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
  transactions  Manage transactions (new|list|show|search|update|delete)
  recurring     Manage recurring payments & income (list|show|new|update|pay|pause|resume|delete)
  reports       Show financial reports (totals, balance, savings rate, categories, monthly trend)
  events        Manage events (list|show|new|update|archive|unarchive|delete)
  categories    Manage categories (list|new|update|delete)
  budget        View and manage budgets (list|set|delete|total)
  debts         Show all debts: loans, installments, custody, recurring
  savings       Manage savings goals (list|show|new|update|contribute|delete)
  wishlist      Manage wishlist items (list|new|update|buy|reopen|delete)

Options:
  -h, --help       Show help for any command
  -v, --version    Show CLI version
  --json           Output as JSON (most commands)

Examples:
  eskala-cash transactions new --type expense --amount 100 -d "Groceries"
  eskala-cash recurring new -d "Dominio anual" --amount 12.20 --currency USD --frequency yearly --next-due 2027-12-29
  eskala-cash reports --period 3m --json
  eskala-cash events new --name "Viaje Cusco" --budget 1500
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
      case "recurring":
        await runRecurring(rest)
        return
      case "reports":
        await runReports(rest)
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
      case "savings":
        await runSavings(rest)
        return
      case "wishlist":
        await runWishlist(rest)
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
