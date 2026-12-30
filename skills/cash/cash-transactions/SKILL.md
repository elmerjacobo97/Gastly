---
name: cash-transactions
description: "Use when managing Eskala Cash transactions and categories with eskala-cash: record, list, show, search, update, or delete expenses, income, and refunds, or create, list, edit, and delete categories (gastos, ingresos, reembolsos, movimientos, categorías)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash transactions & categories (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

All mutations sync directly to the same Supabase database and RLS policies as the Eskala Cash web app. Auth is per-user; there is no offline mode.

## Prerequisites

One-time setup:

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

Config and session live in `~/.eskala-cash/` (`0600`) and tokens auto-refresh on each command.

## Record a transaction

```bash
# Expense
eskala-cash transactions new --type expense --amount 45.50 -d "Almuerzo" \
  --category "Comida" --currency PEN --date 2026-12-30 --json

# Income
eskala-cash transactions new --type income --amount 5000 -d "Sueldo" --json

# Refund (uses an expense category; reduces net spending in budgets & reports)
eskala-cash transactions new --type refund --amount 20 -d "Reembolso cena" \
  --category "Comida" --json

# Linked to an active event (skill cash-events)
eskala-cash transactions new --type expense --amount 120 -d "Boleto tren" \
  --category "Viajes y paseos" --event "Viaje Cusco" --json
```

### Fields

| Flag                  | Rules                                                                          |
| --------------------- | ------------------------------------------------------------------------------ |
| `--type`              | required: `expense` \| `income` \| `refund`                                    |
| `--amount`            | required, positive number (`> 0`)                                              |
| `-d`, `--description` | required, min 2 characters                                                     |
| `--category`          | optional, existing category name (defaults to first category of matching type) |
| `--event`             | optional, active event name or ID                                              |
| `--currency`          | optional: `PEN` (default) \| `USD` \| `MXN`                                    |
| `--date`              | optional: `YYYY-MM-DD` (defaults to today)                                     |
| `--notes`             | optional text                                                                  |

## List, inspect, search, update, delete

```bash
# List with filters
eskala-cash transactions list --month 2026-12 --json
eskala-cash transactions list --from 2026-10-01 --to 2026-12-31 --category "Comida" --currency PEN --json
eskala-cash transactions list --type expense --event "Tour Pacasmayo" --limit 20 --json

# Show one transaction (full UUID or unique 8-char prefix)
eskala-cash transactions show <id> --json

# Search by description
eskala-cash transactions search "almuerzo" --json

# Update (accepts full UUID or unique prefix; use "" to clear --event or --notes)
eskala-cash transactions update <id> --amount 55 -d "Almuerzo equipo" --json
eskala-cash transactions update <id> --currency USD --event "Viaje Cusco" --json
eskala-cash transactions update <id> --event "" --notes "" --json

# Delete
eskala-cash transactions delete <id> --yes --json
```

## Manage categories

```bash
eskala-cash categories list --json
eskala-cash categories list --type expense --json
eskala-cash categories new --name "Suscripciones" --type expense --icon software --color cobalt -d "Apps y dominios" --json
eskala-cash categories update "Suscripciones" -d "Apps, hosting y dominios" --json
eskala-cash categories delete "Suscripciones" --yes --json
```

## Agent checklist

- Always pass `--json` when parsing output.
- List existing categories first (`eskala-cash categories list --type expense --json`) so you pick an accurate category instead of relying on the default.
- Use `--type refund` (not `income`) for reimbursements or split-bill paybacks so net spending stays accurate.
- For `delete`, confirm intent with the user before passing `--yes`.
