import { type InterestCharge } from "@eskala/loan-interest";

export type LoanDirection = "lent" | "borrowed";

export const LOAN_CURRENCIES = ["PEN", "USD", "MXN"] as const;

export type LoanCurrency = (typeof LOAN_CURRENCIES)[number];

export const LOAN_CURRENCY_LABELS: Record<LoanCurrency, string> = {
  PEN: "Soles (PEN)",
  USD: "Dólares (USD)",
  MXN: "Pesos (MXN)",
};

export type LoanPayment = {
  id: string;
  loanId: string;
  disbursementId: string;
  amount: number;
  interestAmount: number;
  principalOnly: boolean;
  occurredOn: string;
  notes: string | null;
};

export type LoanDisbursement = {
  id: string;
  loanId: string;
  amount: number;
  occurredOn: string;
  description: string | null;
  notes: string | null;
  interestRate: number;
  firstInterestOn: string | null;
  nextInterestOn: string | null;
  isSale: boolean;
  outstandingAmount: number;
  pendingInterest: number;
  interestCharges: InterestCharge[];
};

export type Loan = {
  id: string;
  personName: string;
  direction: LoanDirection;
  currency: LoanCurrency;
  expectedOn: string | null;
  notes: string | null;
  disbursements: LoanDisbursement[];
  payments: LoanPayment[];
  accruedInterest: number;
  pendingAmount: number;
  isSettled: boolean;
};

export type LoanCurrencyTotal = {
  currency: LoanCurrency;
  lent: number;
  borrowed: number;
  net: number;
};

export type LoanPersonGroup = {
  key: string;
  personName: string;
  balances: Loan[];
  totals: LoanCurrencyTotal[];
  isSettled: boolean;
};

type LoanHistoryKind = "disbursement" | "interest" | "payment";

export type LoanHistoryEntry = {
  id: string;
  kind: LoanHistoryKind;
  loanId: string;
  currency: LoanCurrency;
  amount: number;
  occurredOn: string;
  description: string | null;
  notes: string | null;
  interestRate: number;
  isSale: boolean;
};

export type LoanMovementRow = LoanHistoryEntry & {
  personName: string;
  direction: LoanDirection;
  expectedOn: string | null;
  isSettled: boolean;
  pendingAmount: number;
  pendingInterest: number;
  interestPaid: number;
  principalOnly: boolean;
  firstInterestOn: string | null;
  nextInterestOn: string | null;
};
