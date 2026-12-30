---
name: cash-budgets
description: "Use when viewing or managing Eskala Cash budgets with eskala-cash: check monthly spending vs standing category limits, set or delete category budgets, and check, set, or delete global monthly budget totals per currency (presupuestos, límites mensuales, cuánto llevo gastado)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash budgets (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Budgets are standing limits per category and currency (`budgets`), plus optional global monthly ceilings per currency (`monthly_budget_totals`). Refunds reduce net spending automatically.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Category budgets

```bash
# Check category budgets vs actual spending (defaults to current month)
eskala-cash budget --json
eskala-cash budget --month 2026-12 --json

# Set or update a standing monthly limit for an expense category
eskala-cash budget set --category "Comida" --amount 800 --currency PEN --json

# Delete a category budget (by category name + currency, or budget UUID)
eskala-cash budget delete "Comida" --currency PEN --yes --json
```

### Fields (`budget set`)

| Flag         | Rules                                       |
| ------------ | ------------------------------------------- |
| `--category` | required, existing `expense` category name  |
| `--amount`   | required, positive number (`> 0`)           |
| `--currency` | optional: `PEN` (default) \| `USD` \| `MXN` |

## Global monthly totals

```bash
# View global monthly spending vs total limits
eskala-cash budget total --json
eskala-cash budget total --month 2026-12 --json

# Set or update the global monthly limit for a currency
eskala-cash budget total set --amount 3000 --currency PEN --json

# Delete the global monthly limit for a currency
eskala-cash budget total delete --currency PEN --yes --json
```

## Agent checklist

- Check `eskala-cash budget --json` and `eskala-cash budget total --json` together for a complete monthly budget picture.
- Category budgets only apply to `expense` categories.
- Confirm with the user before passing `--yes` to `delete`.
