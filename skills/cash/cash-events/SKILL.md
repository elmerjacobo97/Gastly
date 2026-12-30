---
name: cash-events
description: "Use when managing Eskala Cash events (trips, projects, large purchases) with eskala-cash: create, list, inspect net spending and category breakdown, update, archive, unarchive, or delete events (eventos, viajes, proyectos, compras grandes)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.1.0"
---

# Eskala Cash events (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

Events group related transactions (such as a trip or renovation) with an optional budget and date range.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Manage events

Targets accept an event name (exact or unique partial match, accent-insensitive) or UUID.

```bash
# Create an event
eskala-cash events new \
  --name "Viaje Cusco" \
  --budget 1500 \
  --currency PEN \
  --start 2027-02-10 \
  --end 2027-02-15 \
  -d "Vuelos, hotel y tours" \
  --json

# List active, archived, or all events
eskala-cash events list --json
eskala-cash events list --status all --json

# Show detailed totals, budget progress, and category breakdown
eskala-cash events show "Viaje Cusco" --json

# Update (use "" to clear --budget, --start, --end, or --description)
eskala-cash events update "Viaje Cusco" --budget 1800 --end 2027-02-16 --json

# Archive / reactivate
eskala-cash events archive "Viaje Cusco" --json
eskala-cash events unarchive "Viaje Cusco" --json

# Delete (keeps linked transactions intact, only unlinks them)
eskala-cash events delete "Viaje Cusco" --yes --json
```

### Fields (`new` / `update`)

| Flag                  | Rules                                                        |
| --------------------- | ------------------------------------------------------------ |
| `--name`              | required on `new`, 2–120 characters                          |
| `--budget`            | optional positive number (`> 0`); `""` on `update` clears it |
| `--currency`          | optional: `PEN` (default) \| `USD` \| `MXN`                  |
| `--start`, `--end`    | optional `YYYY-MM-DD`; `--end` must be `>= --start`          |
| `--color`             | optional hex color (defaults to `#1d42d0`)                   |
| `-d`, `--description` | optional notes                                               |

## Linking transactions

Once an event is active, link expenses or refunds using `cash-transactions`:

```bash
eskala-cash transactions new --type expense --amount 120 -d "Tour" --event "Viaje Cusco" --json
eskala-cash transactions list --event "Viaje Cusco" --json
```

Archived events reject new transaction links until reactivated with `events unarchive`.

## Agent checklist

- Always pass `--json` when reading spending totals or category breakdowns.
- Remind the user that deleting an event keeps all underlying transactions.
- Confirm with the user before passing `--yes` to `delete`.
