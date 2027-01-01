export type CashConfig = {
  url: string
  publishableKey: string
}

export type CashSession = {
  userId: string
  accessToken: string
  refreshToken: string
}

export type CurrencyCode = "PEN" | "USD" | "MXN"
export type CategoryType = "expense" | "income"
export type TransactionType = "expense" | "income" | "refund"
export type EventStatus = "active" | "archived"
export type RecurringFrequency = "monthly" | "custom_months" | "yearly"
export type RecurringPaymentKind = "fixed" | "variable"
export type WishlistPriority = "low" | "medium" | "high"
export type WishlistStatus = "pending" | "purchased"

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
  description?: string | null
}

export type LoanSummary = {
  id: string
  personName: string
  direction: "lent" | "borrowed"
  currency: string
  totalAmount: number
  paidAmount: number
  pendingPrincipal: number
  pendingInterest: number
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
  currency: string
  frequency: RecurringFrequency
  intervalMonths: number
  paymentKind: RecurringPaymentKind
  nextDueOn: string
  billingDay: number
  isActive: boolean
  type: CategoryType
  categoryId: string | null
  categoryName: string | null
  notes: string | null
  paidOn: string | null
  paidAmount: number | null
  paidCurrency: string | null
}

export type RecurringPaymentHistoryEntry = {
  id: string
  occurredOn: string
  amount: number
  currency: string
  notes: string | null
}

export type RecurringPaymentDetailRecord = RecurringPaymentRecord & {
  history: RecurringPaymentHistoryEntry[]
}

export type BudgetRecord = {
  id: string
  categoryName: string
  amount: number
  currency: string
  spent: number
  month: string
}

export type MonthlyBudgetTotalRecord = {
  id: string
  currency: string
  amount: number
  spent: number
  month: string
}

export type ReportMonthlyPoint = {
  month: string
  income: number
  expenses: number
  balance: number
  recurring: number
  variable: number
}

export type ReportCategoryPoint = {
  categoryName: string
  amount: number
  count: number
  share: number
}

export type ReportTopExpense = {
  id: string
  description: string
  amount: number
  occurredOn: string
  categoryName: string | null
}

export type ReportCurrencySummary = {
  currency: string
  income: number
  grossExpenses: number
  refunds: number
  netExpenses: number
  balance: number
  savingsRate: number
  recurringExpenses: number
  variableExpenses: number
  transactionCount: number
  monthly: ReportMonthlyPoint[]
  categories: ReportCategoryPoint[]
  topExpenses: ReportTopExpense[]
}

export type ReportSummaryRecord = {
  from: string
  to: string
  label: string
  breakdownType: CategoryType
  currencies: ReportCurrencySummary[]
}

export type SavingsGoalRecord = {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  remainingAmount: number
  progress: number
  targetDate: string | null
  color: string
  notes: string | null
  createdAt: string
}

export type WishlistItemRecord = {
  id: string
  name: string
  estimatedPrice: number
  currency: string
  priority: WishlistPriority
  status: WishlistStatus
  url: string | null
  notes: string | null
  createdAt: string
}
