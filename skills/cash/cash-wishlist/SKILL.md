---
name: cash-wishlist
description: "Use when managing Eskala Cash wishlist items with eskala-cash: list planned purchases by status or priority, add a new wishlist item with price/currency/URL, update details, mark as purchased or reopen, or delete an item (lista de deseos, wishlist, compras planeadas)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash wishlist (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Wishlist items sync directly with `wishlist_items` in Supabase.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Manage wishlist items

Targets accept an item name (exact or unique partial match, accent-insensitive), full UUID, or unique ID prefix.

```bash
# List pending, purchased, or all items (optional priority filter)
eskala-cash wishlist list --json
eskala-cash wishlist list --status all --priority high --json

# Add an item
eskala-cash wishlist new \
  --name "Monitor 4K" \
  --price 450 \
  --currency USD \
  --priority high \
  --url "https://example.com/monitor" \
  --notes "Para escritorio" \
  --json

# Update (use "" to clear --url or --notes)
eskala-cash wishlist update "Monitor 4K" --price 399 --priority medium --json

# Mark purchased or move back to pending
eskala-cash wishlist buy "Monitor 4K" --json
eskala-cash wishlist reopen "Monitor 4K" --json

# Delete
eskala-cash wishlist delete "Monitor 4K" --yes --json
```

### Fields (`new` / `update`)

| Flag         | Rules                                              |
| ------------ | -------------------------------------------------- |
| `--name`     | required on `new`, min 2 characters                |
| `--price`    | required on `new`, estimated price (`> 0`)         |
| `--currency` | optional: `PEN` (default) \| `USD` \| `MXN`        |
| `--priority` | optional: `low` \| `medium` (default) \| `high`    |
| `--url`      | optional `http(s)` URL; `""` on `update` clears it |
| `--notes`    | optional text; `""` on `update` clears it          |

## Agent checklist

- Marking an item as purchased (`wishlist buy`) only updates wishlist status; if the user actually bought it and wants the expense recorded, also run `eskala-cash transactions new` (skill `cash-transactions`).
- Confirm with the user before passing `--yes` to `delete`.
