export type GastlyConfig = {
  url: string
  publishableKey: string
}

export type GastlySession = {
  userId: string
  accessToken: string
  refreshToken: string
}

export type CategoryType = "expense" | "income"
export type TransactionType = "expense" | "income" | "refund"
export type EventStatus = "active" | "archived"

export type TransactionRecord = {
  id: string
  type: TransactionType
  amount: number
  currency: string
  description: string
  occurredOn: string
  notes: string | null
  categoryName: string | null
  categoryType: CategoryType | null
  eventId: string | null
  eventName: string | null
  paymentMethod: string
  createdAt: string
}

export type EventRecord = {
  id: string
  name: string
  description: string | null
  budgetAmount: number | null
  currency: string
  color: string
  startDate: string | null
  endDate: string | null
  status: EventStatus
  transactionCount: number
  expenses: Record<string, number>
  budgetSpent: number
  budgetRemaining: number | null
  budgetProgress: number | null
  createdAt: string
}

export type EventCategoryBreakdownRecord = {
  categoryName: string
  currency: string
  amount: number
  transactionCount: number
  share: number
}

export type EventDetailRecord = EventRecord & {
  income: Record<string, number>
  refunds: Record<string, number>
  categories: EventCategoryBreakdownRecord[]
}

export type CategoryRecord = {
  id: string
  name: string
  type: CategoryType
  color: string
  icon: string
}

export type LoanSummary = {
  id: string
  personName: string
  direction: "lent" | "borrowed"
  currency: string
  totalAmount: number
  paidAmount: number
  pendingAmount: number
  isSettled: boolean
  expectedOn: string | null
}

export type InstallmentPurchaseRecord = {
  id: string
  description: string
  installmentAmount: number
  totalInstallments: number
  pendingCount: number
  totalPaid: number
  totalPending: number
}

export type CustodyOrderRecord = {
  id: string
  personName: string
  title: string
  status: string
  totalDeposited: number
  totalDisbursed: number
  balanceHeld: number
  isSettled: boolean
}

export type RecurringPaymentRecord = {
  id: string
  description: string
  amount: number
  frequency: string
  nextDueOn: string
  isActive: boolean
  type: CategoryType
  paidAmount: number | null
}

export type BudgetRecord = {
  id: string
  categoryName: string
  amount: number
  currency: string
  spent: number
  month: string
}
