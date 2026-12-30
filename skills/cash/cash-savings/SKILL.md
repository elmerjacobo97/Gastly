---
name: cash-savings
description: "Use when managing Eskala Cash savings goals with eskala-cash: list goals and progress, inspect a goal, create a new savings goal, edit target amount or target date, add a contribution, or delete a goal (metas de ahorro, aportes, fondo de emergencia, ahorros)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash savings goals (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Savings goals sync directly with `savings_goals` in Supabase.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Manage savings goals

Targets accept a goal name (exact or unique partial match, accent-insensitive), full UUID, or unique ID prefix.

```bash
# List all savings goals with progress %
eskala-cash savings list --json

# Show one goal
eskala-cash savings show "Fondo emergencia" --json

# Create a new goal (future target dates supported)
eskala-cash savings new \
  --name "Fondo emergencia" \
  --target 10000 \
  --target-date 2027-12-31 \
  --notes "6 meses de gastos" \
  --json

# Add a contribution (increments current_amount)
eskala-cash savings contribute "Fondo emergencia" --amount 500 --json

# Update (use "" to clear --target-date or --notes)
eskala-cash savings update "Fondo emergencia" --target 12000 --target-date 2028-06-30 --json

# Delete
eskala-cash savings delete "Fondo emergencia" --yes --json
```

### Fields (`new` / `update`)

| Flag            | Rules                                             |
| --------------- | ------------------------------------------------- |
| `--name`        | required on `new`, min 2 characters               |
| `--target`      | required on `new`, positive number (`> 0`)        |
| `--target-date` | optional `YYYY-MM-DD`; `""` on `update` clears it |
| `--color`       | optional hex color (defaults to `#3f607d`)        |
| `--notes`       | optional text; `""` on `update` clears it         |

## Agent checklist

- Pass `--json` to read `currentAmount`, `targetAmount`, `remainingAmount`, and `progress` (%).
- Confirm with the user before passing `--yes` to `delete`.
