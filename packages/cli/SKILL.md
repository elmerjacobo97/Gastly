# eskala-cash

CLI for Eskala Cash personal finance tracker. Manage transactions, debts, and budgets from the terminal. Designed for use by AI agents.

## Installation

```bash
npm install -g @eskaladev/cash
# or run directly:
npx @eskaladev/cash --help
```

## Setup

```bash
# 1. Configure (reads from .env.local automatically)
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local

# 2. Login
eskala-cash login --email user@example.com --password <password>
```

Session is stored in `~/.eskala-cash/session.json` and refreshed automatically.

## Agent Usage Patterns

All commands support `--json` for machine-readable output.

### Record an expense

```bash
eskala-cash transactions new --type expense --amount 100 -d "Groceries" --json
```

Optional: `--category <name>`, `--event <name-or-id>`, `--date YYYY-MM-DD`, `--notes <text>`, `--currency PEN|USD|MXN` (defaults to PEN).

### Record income

```bash
eskala-cash transactions new --type income --amount 5000 -d "Salary" --json
```

### Record a refund

```bash
eskala-cash transactions new --type refund --amount 10 -d "Split lunch" --category "Food" --json
```

Refunds use expense categories and reduce net spending in budgets and reports without inflating income.

### List recent transactions

```bash
eskala-cash transactions list --month 2026-09 --json
eskala-cash transactions list --type expense --limit 10 --json
eskala-cash transactions list --event "Tour Pacasmayo" --json
```

### Search transactions

```bash
eskala-cash transactions search "groceries" --json
```

### Update a transaction

```bash
eskala-cash transactions update <id> --amount 150 -d "Updated description" --json
# Change currency
eskala-cash transactions update <id> --currency USD --json
# Link or unlink an event
eskala-cash transactions update <id> --event "Tour Pacasmayo" --json
eskala-cash transactions update <id> --event "" --json
```

### Delete a transaction

```bash
eskala-cash transactions delete <id> --yes --json
```

### Check debts (how much do I owe?)

```bash
eskala-cash debts --json
```

Returns: loans (borrowed/lent by currency), pending installments, custody holdings, and recurring payments for the current month.

### Check budget

```bash
eskala-cash budget --month 2026-09 --json
```

### Manage events (trips, projects, large purchases)

```bash
eskala-cash events new --name "Tour Pacasmayo" --budget 300 --currency PEN --json
eskala-cash events list --json
eskala-cash events show "Tour Pacasmayo" --json
eskala-cash events archive "Tour Pacasmayo" --json
eskala-cash events unarchive "Tour Pacasmayo" --json
eskala-cash events delete "Tour Pacasmayo" --yes --json
```

### List categories

```bash
eskala-cash categories list --json
eskala-cash categories list --type expense --json
```

## Output Format

Without `--json`: human-readable table with aligned columns.
With `--json`: JSON array or object, suitable for programmatic consumption.

## Error Handling

- Category not found → exit 1 with available alternatives
- Transaction not found → exit 1
- Not logged in → exit 1 with "Run: eskala-cash login"
- Invalid amount → exit 1

## Currency

Transactions default to PEN and support PEN/USD/MXN. Loans support PEN/USD/MXN.

## Auth

Session tokens auto-refresh on each command. If refresh fails, re-login.
