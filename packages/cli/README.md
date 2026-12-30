# `@eskaladev/cash` (`eskala-cash`)

Node CLI for **Eskala Cash** — personal finance tracker. Manage transactions, debts, budgets, and accounts from the terminal. Designed for both human use and AI agents.

npm package: **`@eskaladev/cash`**. Binary name: **`eskala-cash`**.

## Install

```bash
npm install -g @eskaladev/cash
eskala-cash --version
eskala-cash --help
```

Or run without installing:

```bash
npx @eskaladev/cash --help
```

Package page: https://www.npmjs.com/package/@eskaladev/cash

## Setup (from this repo)

From the repo root:

```bash
pnpm install
pnpm --filter @eskaladev/cash build

# optional: link globally
cd packages/cli
pnpm link --global
```

## Configure and sign in

```bash
# Auto-read from the web app's env file (run from the repo root)
eskala-cash init --from-env apps/web/.env.local

# Or explicit values
eskala-cash init --url https://yadpullgqqehyusoonxs.supabase.co --key <publishable-key>

# Sign in
eskala-cash login --email you@example.com
eskala-cash whoami
eskala-cash logout
```

Config and session live under `~/.eskala-cash/` with `0600` file modes. Authenticated commands auto-refresh tokens before each request.

## Commands

### Transactions

```bash
# Create expense
eskala-cash transactions new --type expense --amount 100 -d "Groceries"

# Create income
eskala-cash transactions new --type income --amount 5000 -d "Salary"

# With options
eskala-cash transactions new --type expense --amount 50 -d "Lunch" \
  --category "Food" --date 2026-09-08 --notes "With team"

# List recent
eskala-cash transactions list
eskala-cash transactions list --month 2026-09 --type expense --limit 10

# Search by description
eskala-cash transactions search "groceries"

# Update
eskala-cash transactions update <id> --amount 150 -d "Updated description"

# Delete (with confirmation)
eskala-cash transactions delete <id>
eskala-cash transactions delete <id> --yes
```

### Categories

```bash
eskala-cash categories list
eskala-cash categories list --type expense
eskala-cash categories list --json
```

### Accounts

```bash
eskala-cash accounts list
eskala-cash accounts list --json
```

### Balance

Account balances grouped by currency (PEN/USD):

```bash
eskala-cash balance
eskala-cash balance --json
```

### Budget

Budget vs actual spending for the month:

```bash
eskala-cash budget
eskala-cash budget --month 2026-09
eskala-cash budget --json
```

### Debts

All debts in one view — loans, installments, custody, and recurring payments:

```bash
eskala-cash debts
eskala-cash debts --json
```

Output includes:

- **Loans borrowed** (I owe) — grouped by currency
- **Loans lent** (they owe me) — grouped by currency
- **Installments** — pending payments
- **Custody** — amounts held for others
- **Recurring payments** — this month's expenses

## JSON Output

All commands support `--json` for machine-readable output. Use with `jq` or pipe to AI agents:

```bash
eskala-cash debts --json | jq '.loansBorrowed'
eskala-cash transactions list --json | jq '.[] | select(.type == "expense")'
```

## Currency

Transactions default to PEN and support PEN, USD, and MXN. Loans and accounts also support these currencies.

## Agent Usage

This CLI is designed for AI agents. See `SKILL.md` for agent-specific patterns.

Quick examples:

```bash
# Record an expense
eskala-cash transactions new --type expense --amount 100 -d "Groceries" --json

# Check debts
eskala-cash debts --json

# Monthly summary
eskala-cash transactions list --month 2026-09 --json
```

## Tests

```bash
pnpm --filter @eskaladev/cash test
```

Unit tests validate flag parsing, config/session parsing, and formatting. They do not call the live backend.

## License

MIT — see [LICENSE](./LICENSE).
