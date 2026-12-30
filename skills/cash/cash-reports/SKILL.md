---
name: cash-reports
description: "Use when viewing or analyzing Eskala Cash financial reports with eskala-cash: monthly or multi-month summaries, income vs net expenses, refunds, balance, savings rate, recurring vs variable split, monthly trends, category breakdowns, and top expenses (reportes financieros, resumen mensual, estadísticas de gastos)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash financial reports (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Reports calculate figures directly from your Supabase transactions using the same multi-currency and refund rules as the web `/reports` view.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Run a report

```bash
# Current month (default)
eskala-cash reports --json

# Preset periods: 1m | 3m | 6m | year | last-year
eskala-cash reports --period 3m --json
eskala-cash reports --period year --currency PEN --json

# Specific month
eskala-cash reports --month 2026-12 --json

# Custom date range, income breakdown, and top 10 expenses
eskala-cash reports --from 2026-01-01 --to 2026-06-30 --type income --top 10 --json
```

### Flags

| Flag             | Rules                                                                         |
| ---------------- | ----------------------------------------------------------------------------- |
| `--period`       | `1m` (default) \| `3m` \| `6m` \| `year` \| `last-year`                       |
| `--month`        | `YYYY-MM` (takes precedence over `--period`)                                  |
| `--from`, `--to` | `YYYY-MM-DD` custom inclusive range                                           |
| `--currency`     | optional filter: `PEN` \| `USD` \| `MXN` (defaults to all currencies present) |
| `--type`         | category breakdown target: `expense` (default, net of refunds) \| `income`    |
| `--top`          | integer `0–50`, number of top single expenses per currency (default `5`)      |
| `--json`         | machine-readable JSON output                                                  |

## JSON output shape

Each currency entry in `currencies[]` includes:

- `income`, `grossExpenses`, `refunds`, `netExpenses`, `balance`, `savingsRate` (%)
- `recurringExpenses`, `variableExpenses`, `transactionCount`
- `monthly[]`: `{ month, income, expenses, balance, recurring, variable }`
- `categories[]`: `{ categoryName, amount, count, share }`
- `topExpenses[]`: `{ id, description, amount, occurredOn, categoryName }`

## Agent checklist

- Never sum different currencies (`PEN`, `USD`, `MXN`) together without explicitly noting or converting them.
- Highlight refunds separately when `refunds > 0` so the user understands why `netExpenses < grossExpenses`.
- For deeper transaction-level drilldown, pair with `eskala-cash transactions list --from ... --to ...` (skill `cash-transactions`).
