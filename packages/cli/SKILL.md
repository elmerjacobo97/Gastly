---
name: eskala-cash
description: Use when managing personal finances in Eskala Cash via the eskala-cash CLI (@eskaladev/cash): record, search, edit, or delete transactions (expenses, income, refunds), manage recurring payments and income (create, edit, pay, pause, resume, delete, including future years), view multi-currency financial reports, manage events (trips, projects), categories, budgets (category and global monthly limits), debts, savings goals, and wishlist items (gastos, ingresos, reembolsos, pagos recurrentes, reportes financieros, eventos, categorías, presupuestos, deudas, metas de ahorro, lista de deseos).
---

# eskala-cash

CLI for Eskala Cash personal finance tracker. Manage transactions, recurring payments, reports, events, categories, budgets, debts, savings goals, and wishlist items from the terminal. Designed for use by AI agents.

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

### Transactions

```bash
# Record an expense, income, or refund
eskala-cash transactions new --type expense --amount 100 -d "Groceries" --json
eskala-cash transactions new --type income --amount 5000 -d "Salary" --json
eskala-cash transactions new --type refund --amount 10 -d "Split lunch" --category "Food" --json

# Optional flags: --category <name>, --event <name-or-id>, --date YYYY-MM-DD, --notes <text>, --currency PEN|USD|MXN

# List with filters
eskala-cash transactions list --month 2026-12 --json
eskala-cash transactions list --from 2026-10-01 --to 2026-12-31 --category "Food" --currency PEN --json
eskala-cash transactions list --type expense --event "Tour Pacasmayo" --limit 20 --json

# Show, search, update, delete (accepts full UUID or unique 8-char prefix)
eskala-cash transactions show <id> --json
eskala-cash transactions search "groceries" --json
eskala-cash transactions update <id> --amount 150 -d "Updated description" --json
eskala-cash transactions update <id> --currency USD --event "Tour Pacasmayo" --json
eskala-cash transactions update <id> --event "" --json
eskala-cash transactions delete <id> --yes --json
```

Refunds use expense categories and reduce net spending in budgets and reports without inflating income.

### Recurring payments & income

```bash
# Create monthly, yearly, or custom-interval recurring payment/income (future years supported)
eskala-cash recurring new -d "Dominio anual" --amount 12.20 --currency USD \
  --category "Suscripciones" --frequency yearly --next-due 2027-12-29 --json
eskala-cash recurring new -d "Sueldo" --type income --amount 5000 \
  --frequency monthly --next-due 2027-01-30 --json
eskala-cash recurring new -d "Mantenimiento" --amount 200 \
  --frequency custom_months --interval 3 --kind variable --next-due 2027-03-15 --json

# List and inspect (with payment history)
eskala-cash recurring list --json
eskala-cash recurring list --status all --type expense --json
eskala-cash recurring show "Dominio anual" --json

# Update, pay (records transaction & advances next_due_on), pause, resume, delete
eskala-cash recurring update "Dominio anual" --amount 14.00 --next-due 2027-12-29 --json
eskala-cash recurring pay "Dominio anual" --amount 12.20 --date 2026-12-29 --json
eskala-cash recurring pause "Dominio anual" --json
eskala-cash recurring resume "Dominio anual" --next-due 2027-12-29 --json
eskala-cash recurring delete "Dominio anual" --yes --json
```

### Reports

```bash
# Current month report (default)
eskala-cash reports --json

# Preset periods: 1m | 3m | 6m | year | last-year
eskala-cash reports --period 3m --json
eskala-cash reports --period year --currency PEN --json

# Specific month or custom date range
eskala-cash reports --month 2026-12 --json
eskala-cash reports --from 2026-01-01 --to 2026-06-30 --type income --top 10 --json
```

Returns per currency: `income`, `grossExpenses`, `refunds`, `netExpenses`, `balance`, `savingsRate`, `recurringExpenses`, `variableExpenses`, `monthly` trend, `categories` breakdown with percentage share, and `topExpenses`.

### Events (trips, projects, large purchases)

```bash
eskala-cash events new --name "Tour Pacasmayo" --budget 300 --currency PEN --start 2027-01-10 --end 2027-01-12 --json
eskala-cash events list --json
eskala-cash events list --status all --json
eskala-cash events show "Tour Pacasmayo" --json
eskala-cash events update "Tour Pacasmayo" --budget 450 --json
eskala-cash events archive "Tour Pacasmayo" --json
eskala-cash events unarchive "Tour Pacasmayo" --json
eskala-cash events delete "Tour Pacasmayo" --yes --json
```

### Categories

```bash
eskala-cash categories list --json
eskala-cash categories list --type expense --json
eskala-cash categories new --name "Suscripciones" --type expense --icon repeat --color blue --json
eskala-cash categories update "Suscripciones" -d "Apps, hosting, dominios" --json
eskala-cash categories delete "Suscripciones" --yes --json
```

### Budgets

```bash
# Standing category budgets vs actual spending
eskala-cash budget --month 2026-12 --json
eskala-cash budget set --category "Comida" --amount 800 --currency PEN --json
eskala-cash budget delete "Comida" --currency PEN --yes --json

# Global monthly budget limits
eskala-cash budget total --month 2026-12 --json
eskala-cash budget total set --amount 3000 --currency PEN --json
eskala-cash budget total delete --currency PEN --yes --json
```

### Debts (how much do I owe?)

```bash
eskala-cash debts --json
```

Returns: loans (borrowed/lent by currency), pending installments, custody holdings, and recurring payments for the current month.

### Savings goals

```bash
eskala-cash savings list --json
eskala-cash savings show "Fondo emergencia" --json
eskala-cash savings new --name "Fondo emergencia" --target 10000 --target-date 2027-12-31 --json
eskala-cash savings contribute "Fondo emergencia" --amount 500 --json
eskala-cash savings update "Fondo emergencia" --target 12000 --json
eskala-cash savings delete "Fondo emergencia" --yes --json
```

### Wishlist

```bash
eskala-cash wishlist list --json
eskala-cash wishlist list --status all --priority high --json
eskala-cash wishlist new --name "Teclado mecánico" --price 120 --currency USD --priority medium --json
eskala-cash wishlist update "Teclado" --price 99 --priority high --json
eskala-cash wishlist buy "Teclado" --json
eskala-cash wishlist reopen "Teclado" --json
eskala-cash wishlist delete "Teclado" --yes --json
```

## Output Format

Without `--json`: human-readable table with aligned columns.
With `--json`: JSON array or object, suitable for programmatic consumption.

## Error Handling

- Resource not found → exit 1 with hint
- Ambiguous name or short ID → exit 1 listing matches
- Not logged in → exit 1 with "Run: eskala-cash login"
- Invalid amount / date / currency → exit 1

## Currency

Supported currencies: `PEN` (default), `USD`, `MXN`.

## Auth

Session tokens auto-refresh on each command. If refresh fails, re-login.
