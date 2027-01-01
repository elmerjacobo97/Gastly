---
name: cash-debts
description: "Use when checking debts and pending commitments in Eskala Cash with eskala-cash: borrowed loans (what I owe), lent loans (what others owe me), pending installment purchases, custody balances held for others, and active recurring expenses (deudas, préstamos, cuotas pendientes, custodia, cuánto debo)."
license: MIT
metadata:
  author: elmerjacobo97
  version: "3.2.0"
---

# Eskala Cash debts overview (`eskala-cash`)

Use the global binary **`eskala-cash`**:

```bash
npm install -g @eskaladev/cash
eskala-cash --version
```

`debts` provides a read-only consolidated snapshot across loans, installment purchases, custody orders, and active recurring expenses.

## Prerequisites

```bash
eskala-cash init --from-env /path/to/eskala-cash/apps/web/.env.local
eskala-cash login --email "<email>"
eskala-cash whoami
```

## Check debts

```bash
# Human-readable summary
eskala-cash debts

# Machine-readable JSON
eskala-cash debts --json
```

## JSON output sections

| Field           | Contents                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `loansBorrowed` | Unsettled loans I owe, grouped with `currency`, `totalAmount`, `paidAmount`, `pendingPrincipal`, `pendingInterest`, `pendingAmount` (principal + interest), `expectedOn` |
| `loansLent`     | Unsettled loans owed to me                                                                                                                                               |
| `installments`  | Active installment purchases with `pendingCount`, `totalPaid`, `totalPending`                                                                                            |
| `custody`       | Unsettled custody orders with `balanceHeld` (money held for others)                                                                                                      |
| `recurring`     | Active recurring expenses with `currency`, `amount`, `nextDueOn`, and `paidAmount` this month                                                                            |

## Agent checklist

- Use `pendingAmount` as the balance. Never compute it as `totalAmount - paidAmount`: payments can include interest.
- Keep currencies separate (`PEN`, `USD`, `MXN`) when summarizing totals.
- Clearly distinguish `loansBorrowed` (money the user owes), `loansLent` (money owed to the user), and `custody` (third-party funds held in custody).
- To create, edit, pay, or pause recurring bills shown here, switch to skill `cash-recurring`.
