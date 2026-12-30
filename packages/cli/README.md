# `@eskaladev/cash` (`eskala-cash`)

Node CLI for **Eskala Cash** — personal finance tracker. Manage transactions, recurring payments, reports, events, categories, budgets, debts, savings goals, and wishlist items from the terminal. Designed for both human use and AI agents.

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
# Create expense, income, or refund
eskala-cash transactions new --type expense --amount 100 -d "Groceries"
eskala-cash transactions new --type income --amount 5000 -d "Salary"
eskala-cash transactions new --type refund --amount 20 -d "Split lunch" --category "Food"

# List with filters
eskala-cash transactions list
eskala-cash transactions list --month 2026-12 --type expense --category "Food" --currency PEN --limit 20
eskala-cash transactions list --from 2026-10-01 --to 2026-12-31 --event "Tour Pacasmayo"

# Show, search, update, delete (full UUID or unique prefix)
eskala-cash transactions show <id>
eskala-cash transactions search "groceries"
eskala-cash transactions update <id> --amount 150 -d "Updated description"
eskala-cash transactions delete <id> --yes
```

### Recurring payments & income

```bash
# Create recurring payment (monthly, yearly, or custom_months)
eskala-cash recurring new -d "Dominio anual" --amount 12.20 --currency USD \
  --frequency yearly --next-due 2027-12-29

# List, inspect, update, pay, pause/resume, delete
eskala-cash recurring list --status active
eskala-cash recurring show "Dominio anual"
eskala-cash recurring update "Dominio anual" --amount 14.00
eskala-cash recurring pay "Dominio anual" --date 2026-12-29
eskala-cash recurring pause "Dominio anual"
eskala-cash recurring resume "Dominio anual" --next-due 2027-12-29
eskala-cash recurring delete "Dominio anual" --yes
```

### Reports

```bash
eskala-cash reports
eskala-cash reports --period 3m
eskala-cash reports --month 2026-12 --currency PEN
eskala-cash reports --from 2026-01-01 --to 2026-12-31 --type expense --top 10 --json
```

### Events

```bash
eskala-cash events list
eskala-cash events show "Tour Pacasmayo"
eskala-cash events new --name "Tour Pacasmayo" --budget 300 --currency PEN
eskala-cash events update "Tour Pacasmayo" --budget 450
eskala-cash events archive "Tour Pacasmayo"
eskala-cash events unarchive "Tour Pacasmayo"
eskala-cash events delete "Tour Pacasmayo" --yes
```

### Categories

```bash
eskala-cash categories list --type expense
eskala-cash categories new --name "Suscripciones" --type expense
eskala-cash categories update "Suscripciones" -d "Apps y dominios"
eskala-cash categories delete "Suscripciones" --yes
```

### Budget

```bash
eskala-cash budget --month 2026-12
eskala-cash budget set --category "Comida" --amount 800 --currency PEN
eskala-cash budget delete "Comida" --currency PEN --yes
eskala-cash budget total --month 2026-12
eskala-cash budget total set --amount 3000 --currency PEN
eskala-cash budget total delete --currency PEN --yes
```

### Debts

```bash
eskala-cash debts
eskala-cash debts --json
```

### Savings goals

```bash
eskala-cash savings list
eskala-cash savings show "Fondo emergencia"
eskala-cash savings new --name "Fondo emergencia" --target 10000 --target-date 2027-12-31
eskala-cash savings contribute "Fondo emergencia" --amount 500
eskala-cash savings update "Fondo emergencia" --target 12000
eskala-cash savings delete "Fondo emergencia" --yes
```

### Wishlist

```bash
eskala-cash wishlist list
eskala-cash wishlist new --name "Monitor 4K" --price 450 --currency USD --priority high
eskala-cash wishlist update "Monitor 4K" --price 400
eskala-cash wishlist buy "Monitor 4K"
eskala-cash wishlist reopen "Monitor 4K"
eskala-cash wishlist delete "Monitor 4K" --yes
```

## JSON Output

All commands support `--json` for machine-readable output:

```bash
eskala-cash reports --period 3m --json
eskala-cash recurring list --json
eskala-cash debts --json | jq '.loansBorrowed'
```

## Tests

```bash
pnpm --filter @eskaladev/cash test
```

## License

MIT — see [LICENSE](./LICENSE).
