---
name: cash-recurring
description: "Use when managing Eskala Cash recurring payments and recurring income with eskala-cash: create, list, inspect payment history, edit, register a payment/collection (advancing next_due_on), pause, resume, or delete monthly, yearly, or custom-interval bills (pagos recurrentes, suscripciones, cobros periódicos)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash recurring payments (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Recurring items sync to `recurring_expenses` in Supabase with the same schedule and payment rules as the web app.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Create a recurring payment or income

Future years (e.g. `2027-12-29`) are fully supported.

```bash
# Yearly subscription / domain renewal
eskala-cash recurring new \
  -d "Dominio Cloudflare (eskala.dev)" \
  --amount 12.20 \
  --currency USD \
  --category "Suscripciones" \
  --frequency yearly \
  --kind fixed \
  --next-due 2027-12-29 \
  --json

# Monthly recurring income
eskala-cash recurring new \
  -d "Sueldo" \
  --type income \
  --amount 5000 \
  --frequency monthly \
  --next-due 2027-01-30 \
  --json

# Custom interval (every 3 months, variable amount)
eskala-cash recurring new \
  -d "Mantenimiento" \
  --amount 200 \
  --frequency custom_months \
  --interval 3 \
  --kind variable \
  --next-due 2027-03-15 \
  --json
```

### Fields

| Flag                  | Rules                                                                     |
| --------------------- | ------------------------------------------------------------------------- |
| `-d`, `--description` | required, min 2 characters                                                |
| `--amount`            | required, estimated amount (`> 0`)                                        |
| `--type`              | optional: `expense` (default) \| `income`                                 |
| `--currency`          | optional: `PEN` (default) \| `USD` \| `MXN`                               |
| `--category`          | optional, existing category name of matching type                         |
| `--frequency`         | optional: `monthly` (default) \| `yearly` \| `custom_months`              |
| `--interval`          | integer `1–120` months (required when `--frequency custom_months`)        |
| `--kind`              | optional: `fixed` (default) \| `variable`                                 |
| `--next-due`          | optional: `YYYY-MM-DD` (defaults to today; any valid future date allowed) |
| `--notes`             | optional text                                                             |

## List, inspect, update, pay, pause, resume, delete

Targets accept a name (exact or unique partial match, accent-insensitive), full UUID, or unique ID prefix.

```bash
# List active, paused, or all
eskala-cash recurring list --json
eskala-cash recurring list --status all --type expense --json
eskala-cash recurring list --month 2026-12 --json

# Inspect details + recent payment history
eskala-cash recurring show "Dominio Cloudflare" --json

# Update fields (use "" to clear --notes)
eskala-cash recurring update "Dominio Cloudflare" --amount 14.00 --next-due 2027-12-29 --json

# Register payment/collection: creates linked transaction AND advances next_due_on
eskala-cash recurring pay "Claude Code" --amount 23.60 --date 2026-12-29 --json

# Pause or resume (resume can also update amount/currency/frequency/next-due)
eskala-cash recurring pause "Netflix" --json
eskala-cash recurring resume "Netflix" --amount 44.90 --next-due 2027-01-15 --json

# Delete (keeps historical transactions)
eskala-cash recurring delete "Netflix" --yes --json
```

## Agent checklist

- Check existing recurring items (`eskala-cash recurring list --status all --json`) before creating to avoid duplicates.
- Check categories (`eskala-cash categories list --type expense --json`) so subscriptions, services, and technology items get the right category.
- Use `recurring pay` (not `transactions new`) when paying a scheduled bill so `next_due_on` advances automatically.
- Confirm with the user before passing `--yes` to `delete`.
