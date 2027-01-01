"use server";

import { format } from "date-fns";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
import { computeLoanInterest } from "@/features/loans/lib/loan-interest";
import {
  editLoanPersonSchema,
  loanDisbursementIdSchema,
  loanDisbursementSchema,
  loanIdSchema,
  loanIdsSchema,
  loanPaymentIdSchema,
  loanPaymentSchema,
  loanSchema,
  loanSettlementSchema,
  type EditLoanPersonValues,
  type LoanDisbursementValues,
  type LoanPaymentValues,
  type LoanSettlementValues,
  type LoanValues,
} from "@/features/loans/schemas/loan-schemas";
import {
  allocateOffset,
  normalizePersonName,
} from "@/features/loans/lib/group-loans";
import {
  buildSettlement,
  settlementDateError,
} from "@/features/loans/lib/loan-settlement";
import { getLoans } from "@/features/loans/server/queries";

const OFFSET_NOTE = "Compensación";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Debes iniciar sesión.");

  return { supabase, userId: user.id };
}

function revalidateLoans() {
  revalidatePath("/loans", "layout");
}

function revalidateLoansAndIncome() {
  revalidateLoans();
  revalidatePath("/transactions");
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/budgets");
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

async function validateLoanPayment(
  supabase: ServerClient,
  disbursementId: string,
  values: LoanPaymentValues,
  excludedPaymentId?: string,
) {
  const { data: disbursement, error: disbursementError } = await supabase
    .from("loan_disbursements")
    .select(
      "id, amount, occurred_on, interest_rate, first_interest_on, description, is_sale",
    )
    .eq("id", disbursementId)
    .single();

  if (disbursementError || !disbursement) {
    throw new Error(disbursementError?.message ?? "Préstamo no encontrado.");
  }
  if (values.occurredOn < disbursement.occurred_on) {
    throw new Error("La devolución no puede ser anterior al préstamo.");
  }

  let paymentsQuery = supabase
    .from("loan_payments")
    .select("id, disbursement_id, amount, occurred_on, principal_only")
    .eq("disbursement_id", disbursementId);
  if (excludedPaymentId) {
    paymentsQuery = paymentsQuery.neq("id", excludedPaymentId);
  }

  const { data: payments, error: paymentsError } = await paymentsQuery;
  if (paymentsError) throw new Error(paymentsError.message);

  const paymentInputs = (payments ?? []).map((payment) => ({
    id: payment.id,
    disbursementId: payment.disbursement_id,
    amount: Number(payment.amount),
    occurredOn: payment.occurred_on,
    principalOnly: payment.principal_only,
  }));
  paymentInputs.push({
    id: excludedPaymentId ?? "new-payment",
    disbursementId,
    amount: values.amount,
    occurredOn: values.occurredOn,
    principalOnly: values.principalOnly ?? false,
  });
  const asOf = paymentInputs.reduce(
    (latest, payment) =>
      payment.occurredOn > latest ? payment.occurredOn : latest,
    values.occurredOn,
  );
  const summary = computeLoanInterest(
    [
      {
        id: disbursement.id,
        amount: Number(disbursement.amount),
        occurredOn: disbursement.occurred_on,
        interestRate: Number(disbursement.interest_rate ?? 0),
        firstInterestOn: disbursement.first_interest_on,
      },
    ],
    paymentInputs,
    asOf,
  );

  if (summary.unappliedAmount > 0) {
    throw new Error(
      values.principalOnly
        ? "El monto supera el capital pendiente de este préstamo."
        : "El monto supera el saldo pendiente de este préstamo.",
    );
  }

  return disbursement;
}

type SaleIncome = {
  paymentId: string;
  description: string | null;
  amount: number;
  occurredOn: string;
  notes?: string;
};

async function ensureIncomeCategory(
  supabase: ServerClient,
  userId: string,
  name: string,
) {
  const { data, error } = await supabase
    .from("categories")
    .upsert(
      { user_id: userId, name, type: "income" },
      { onConflict: "user_id,type,name" },
    )
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

async function createSaleIncomes(
  supabase: ServerClient,
  userId: string,
  loan: { personName: string; currency: string },
  sales: SaleIncome[],
) {
  const categoryId = await ensureIncomeCategory(supabase, userId, "Ventas");

  const { error } = await supabase.from("transactions").insert(
    sales.map((sale) => ({
      user_id: userId,
      category_id: categoryId,
      type: "income" as const,
      amount: sale.amount,
      currency: loan.currency,
      description: sale.description
        ? `Venta a ${loan.personName}: ${sale.description}`
        : `Venta a ${loan.personName}`,
      occurred_on: sale.occurredOn,
      notes: sale.notes || null,
      loan_payment_id: sale.paymentId,
    })),
  );
  if (error) throw new Error(error.message);
}

/**
 * Keeps one income per payment for the interest it covered. Changing a payment
 * or the rate can move the split of later payments, so all are recalculated.
 */
async function syncInterestIncomes(
  supabase: ServerClient,
  userId: string,
  disbursementId: string,
) {
  const { data: disbursement, error: disbursementError } = await supabase
    .from("loan_disbursements")
    .select(
      "id, amount, occurred_on, interest_rate, first_interest_on, description, is_sale, loans(direction, person_name, currency)",
    )
    .eq("id", disbursementId)
    .single();
  if (disbursementError) throw new Error(disbursementError.message);
  const loan = disbursement.loans;
  // Sales already record the full payment, interest included, as income.
  if (!loan || loan.direction !== "lent" || disbursement.is_sale) return;

  const { data: payments, error: paymentsError } = await supabase
    .from("loan_payments")
    .select("id, amount, occurred_on, notes, principal_only")
    .eq("disbursement_id", disbursementId);
  if (paymentsError) throw new Error(paymentsError.message);
  if (payments.length === 0) return;

  const { data: incomes, error: incomesError } = await supabase
    .from("transactions")
    .select("id, amount, occurred_on, loan_payment_id")
    .in(
      "loan_payment_id",
      payments.map((payment) => payment.id),
    );
  if (incomesError) throw new Error(incomesError.message);

  const lastPaymentOn = payments.reduce(
    (latest, payment) =>
      payment.occurred_on > latest ? payment.occurred_on : latest,
    disbursement.occurred_on,
  );
  const summary = computeLoanInterest(
    [
      {
        id: disbursement.id,
        amount: Number(disbursement.amount),
        occurredOn: disbursement.occurred_on,
        interestRate: Number(disbursement.interest_rate),
        firstInterestOn: disbursement.first_interest_on,
      },
    ],
    payments.map((payment) => ({
      id: payment.id,
      disbursementId,
      amount: Number(payment.amount),
      occurredOn: payment.occurred_on,
      principalOnly: payment.principal_only,
    })),
    lastPaymentOn,
  );
  const interestByPayment = new Map(
    summary.payments.map((item) => [item.id, item.interestPaid]),
  );
  const incomeByPayment = new Map(
    incomes.map((income) => [income.loan_payment_id, income]),
  );

  const missing: typeof payments = [];
  const changed: { id: string; amount: number; occurredOn: string }[] = [];
  const staleIncomeIds: string[] = [];
  for (const payment of payments) {
    // Offsets settle debts without cash, so they are not income.
    const interest =
      payment.notes === OFFSET_NOTE
        ? 0
        : (interestByPayment.get(payment.id) ?? 0);
    const income = incomeByPayment.get(payment.id);
    if (interest <= 0) {
      if (income) staleIncomeIds.push(income.id);
    } else if (!income) {
      missing.push({ ...payment, amount: interest });
    } else if (
      Number(income.amount) !== interest ||
      income.occurred_on !== payment.occurred_on
    ) {
      changed.push({
        id: income.id,
        amount: interest,
        occurredOn: payment.occurred_on,
      });
    }
  }

  const updates = await Promise.all(
    changed.map((income) =>
      supabase
        .from("transactions")
        .update({ amount: income.amount, occurred_on: income.occurredOn })
        .eq("id", income.id),
    ),
  );
  const updateError = updates.find((result) => result.error)?.error;
  if (updateError) throw new Error(updateError.message);

  if (staleIncomeIds.length > 0) {
    const { error } = await supabase
      .from("transactions")
      .delete()
      .in("id", staleIncomeIds);
    if (error) throw new Error(error.message);
  }
  if (missing.length === 0) return;

  const categoryId = await ensureIncomeCategory(supabase, userId, "Intereses");
  const { error } = await supabase.from("transactions").insert(
    missing.map((payment) => ({
      user_id: userId,
      category_id: categoryId,
      type: "income" as const,
      amount: payment.amount,
      currency: loan.currency,
      description: disbursement.description
        ? `Interés de ${loan.person_name}: ${disbursement.description}`
        : `Interés de ${loan.person_name}`,
      occurred_on: payment.occurred_on,
      notes: payment.notes,
      loan_payment_id: payment.id,
    })),
  );
  if (error) throw new Error(error.message);
}

function firstInterestDate(values: {
  interestRate: number;
  firstInterestOn?: string;
}) {
  return values.interestRate > 0 ? values.firstInterestOn || null : null;
}

async function syncLoanTotals(supabase: ServerClient, loanId: string) {
  const { data, error } = await supabase
    .from("loan_disbursements")
    .select("amount, occurred_on")
    .eq("loan_id", loanId);

  if (error) throw new Error(error.message);

  const amount = (data ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
  let loanedOn = data?.[0]?.occurred_on ?? null;
  for (const row of data ?? []) {
    if (!loanedOn || row.occurred_on < loanedOn) loanedOn = row.occurred_on;
  }

  const { error: updateError } = await supabase
    .from("loans")
    .update({ amount, loaned_on: loanedOn })
    .eq("id", loanId);
  if (updateError) throw new Error(updateError.message);
}

export async function createLoan(rawValues: LoanValues): Promise<void> {
  const values = parseOrThrow(loanSchema, rawValues);
  const { supabase, userId } = await requireUser();
  const personName = values.personName.trim();
  const normalized = normalizePersonName(personName);

  const { data: existing, error: existingError } = await supabase
    .from("loans")
    .select("id, person_name")
    .eq("user_id", userId)
    .eq("direction", values.direction)
    .eq("currency", values.currency);

  if (existingError) throw new Error(existingError.message);

  const match = existing?.find(
    (loan) => normalizePersonName(loan.person_name) === normalized,
  );

  if (match) {
    const { error } = await supabase.from("loan_disbursements").insert({
      loan_id: match.id,
      amount: values.amount,
      occurred_on: values.loanedOn,
      description: values.description || null,
      interest_rate: values.interestRate ?? 0,
      first_interest_on: firstInterestDate(values),
      is_sale: values.isSale,
    });
    if (error) throw new Error(error.message);

    await syncLoanTotals(supabase, match.id);

    if (values.expectedOn) {
      const { error: expectedError } = await supabase
        .from("loans")
        .update({ expected_on: values.expectedOn })
        .eq("id", match.id);
      if (expectedError) throw new Error(expectedError.message);
    }

    revalidateLoans();
    return;
  }

  const { data: loan, error } = await supabase
    .from("loans")
    .insert({
      user_id: userId,
      direction: values.direction,
      person_name: personName,
      amount: values.amount,
      currency: values.currency,
      expected_on: values.expectedOn || null,
      loaned_on: values.loanedOn,
      notes: values.description || null,
    })
    .select("id")
    .single();

  if (error || !loan)
    throw new Error(error?.message ?? "No se pudo registrar el préstamo.");

  const { error: disbursementError } = await supabase
    .from("loan_disbursements")
    .insert({
      loan_id: loan.id,
      amount: values.amount,
      occurred_on: values.loanedOn,
      description: values.description || null,
      interest_rate: values.interestRate ?? 0,
      first_interest_on: firstInterestDate(values),
      is_sale: values.isSale,
    });

  if (disbursementError) {
    await supabase.from("loans").delete().eq("id", loan.id);
    throw new Error(disbursementError.message);
  }

  revalidateLoans();
}

export async function updateLoanPerson(
  rawIds: string[],
  rawValues: EditLoanPersonValues,
): Promise<void> {
  const ids = parseOrThrow(loanIdsSchema, rawIds);
  const values = parseOrThrow(editLoanPersonSchema, rawValues);
  if (ids.length === 0) throw new Error("No hay préstamos para actualizar.");
  const { supabase } = await requireUser();

  const { error } = await supabase
    .from("loans")
    .update({
      person_name: values.personName.trim(),
      expected_on: values.expectedOn || null,
    })
    .in("id", ids);
  if (error) throw new Error(error.message);
  revalidateLoans();
}

export async function deleteLoanBalances(rawIds: string[]): Promise<void> {
  const ids = parseOrThrow(loanIdsSchema, rawIds);
  const { supabase } = await requireUser();

  if (ids.length > 0) {
    const { error } = await supabase.from("loans").delete().in("id", ids);
    if (error) throw new Error(error.message);
    revalidateLoans();
  }
}

export async function recordLoanPayment(
  rawLoanId: string,
  rawDisbursementId: string,
  rawValues: LoanPaymentValues,
): Promise<void> {
  const loanId = parseOrThrow(loanIdSchema, rawLoanId);
  const disbursementId = parseOrThrow(
    loanDisbursementIdSchema,
    rawDisbursementId,
  );
  const values = parseOrThrow(loanPaymentSchema, rawValues);
  const { supabase, userId } = await requireUser();
  const disbursement = await validateLoanPayment(
    supabase,
    disbursementId,
    values,
  );

  const { data: payment, error } = await supabase
    .from("loan_payments")
    .insert({
      loan_id: loanId,
      disbursement_id: disbursementId,
      amount: values.amount,
      occurred_on: values.occurredOn,
      notes: values.notes || null,
      principal_only: values.principalOnly ?? false,
    })
    .select("id")
    .single();
  if (error || !payment) {
    throw new Error(error?.message ?? "No se pudo registrar el pago.");
  }

  if (!disbursement.is_sale) {
    if (Number(disbursement.interest_rate) > 0) {
      try {
        await syncInterestIncomes(supabase, userId, disbursementId);
      } catch (incomeError) {
        await supabase.from("loan_payments").delete().eq("id", payment.id);
        throw incomeError;
      }
    }
    revalidateLoansAndIncome();
    return;
  }

  try {
    const { data: loan, error: loanError } = await supabase
      .from("loans")
      .select("person_name, currency")
      .eq("id", loanId)
      .single();
    if (loanError || !loan) {
      throw new Error(loanError?.message ?? "Préstamo no encontrado.");
    }
    await createSaleIncomes(
      supabase,
      userId,
      { personName: loan.person_name, currency: loan.currency },
      [
        {
          paymentId: payment.id,
          description: disbursement.description,
          amount: values.amount,
          occurredOn: values.occurredOn,
          notes: values.notes,
        },
      ],
    );
  } catch (incomeError) {
    await supabase.from("loan_payments").delete().eq("id", payment.id);
    throw incomeError;
  }
  revalidateLoansAndIncome();
}

export async function settleLoan(
  rawLoanId: string,
  rawValues: LoanSettlementValues,
): Promise<void> {
  const loanId = parseOrThrow(loanIdSchema, rawLoanId);
  const values = parseOrThrow(loanSettlementSchema, rawValues);
  const { supabase, userId } = await requireUser();

  const loan = (await getLoans()).find((item) => item.id === loanId);
  if (!loan) throw new Error("Préstamo no encontrado.");

  const today = format(new Date(), "yyyy-MM-dd");
  const dateError = settlementDateError(loan, values.occurredOn, today);
  if (dateError) throw new Error(dateError);

  const { items } = buildSettlement(loan, values.occurredOn);
  if (items.length === 0) throw new Error("No hay saldo pendiente.");

  const { data: payments, error } = await supabase
    .from("loan_payments")
    .insert(
      items.map((item) => ({
        loan_id: loanId,
        disbursement_id: item.disbursementId,
        amount: item.amount,
        occurred_on: values.occurredOn,
        notes: values.notes || null,
      })),
    )
    .select("id, disbursement_id");
  if (error || !payments) {
    throw new Error(error?.message ?? "No se pudo registrar el pago.");
  }

  const itemsById = new Map(items.map((item) => [item.disbursementId, item]));
  const sales = payments.flatMap((payment): SaleIncome[] => {
    const item = itemsById.get(payment.disbursement_id);
    if (!item?.isSale) return [];
    return [
      {
        paymentId: payment.id,
        description: item.description,
        amount: item.amount,
        occurredOn: values.occurredOn,
        notes: values.notes,
      },
    ];
  });
  const interestItems = items.filter((item) => item.hasInterest);

  try {
    if (sales.length > 0) {
      await createSaleIncomes(supabase, userId, loan, sales);
    }
    await Promise.all(
      interestItems.map((item) =>
        syncInterestIncomes(supabase, userId, item.disbursementId),
      ),
    );
  } catch (incomeError) {
    const { error: rollbackError } = await supabase
      .from("loan_payments")
      .delete()
      .in(
        "id",
        payments.map((payment) => payment.id),
      );
    if (rollbackError) {
      throw new Error(
        "Los pagos se guardaron sin su ingreso. Elimínalos del historial e inténtalo de nuevo.",
      );
    }
    throw incomeError;
  }
  revalidateLoansAndIncome();
}

export async function compensateLoans(
  rawLentLoanId: string,
  rawBorrowedLoanId: string,
): Promise<void> {
  const lentLoanId = parseOrThrow(loanIdSchema, rawLentLoanId);
  const borrowedLoanId = parseOrThrow(loanIdSchema, rawBorrowedLoanId);
  const { supabase } = await requireUser();

  const loans = await getLoans();
  const lent = loans.find((loan) => loan.id === lentLoanId);
  const borrowed = loans.find((loan) => loan.id === borrowedLoanId);
  if (!lent || !borrowed) throw new Error("Préstamo no encontrado.");
  if (
    lent.direction !== "lent" ||
    borrowed.direction !== "borrowed" ||
    lent.currency !== borrowed.currency ||
    normalizePersonName(lent.personName) !==
      normalizePersonName(borrowed.personName)
  ) {
    throw new Error(
      "Solo se compensan saldos opuestos de la misma persona y moneda.",
    );
  }

  // ponytail: offsets settle sale debts without cash, so no income is recorded.
  const amount = Math.min(lent.pendingAmount, borrowed.pendingAmount);
  if (amount <= 0) throw new Error("No hay saldo para compensar.");

  const occurredOn = format(new Date(), "yyyy-MM-dd");
  const rows = [lent, borrowed].flatMap((loan) =>
    allocateOffset(loan.disbursements, amount).map((allocation) => ({
      loan_id: loan.id,
      disbursement_id: allocation.disbursementId,
      amount: allocation.amount,
      occurred_on: occurredOn,
      notes: OFFSET_NOTE,
    })),
  );

  const { error } = await supabase.from("loan_payments").insert(rows);
  if (error) throw new Error(error.message);
  revalidateLoans();
}

export async function updateLoanPayment(
  rawId: string,
  rawValues: LoanPaymentValues,
): Promise<void> {
  const id = parseOrThrow(loanPaymentIdSchema, rawId);
  const values = parseOrThrow(loanPaymentSchema, rawValues);
  const { supabase, userId } = await requireUser();

  const { data: payment, error: paymentError } = await supabase
    .from("loan_payments")
    .select("disbursement_id")
    .eq("id", id)
    .single();
  if (paymentError || !payment) {
    throw new Error(paymentError?.message ?? "Devolución no encontrada.");
  }

  const disbursement = await validateLoanPayment(
    supabase,
    payment.disbursement_id,
    values,
    id,
  );

  const { error } = await supabase
    .from("loan_payments")
    .update({
      amount: values.amount,
      occurred_on: values.occurredOn,
      notes: values.notes || null,
      principal_only: values.principalOnly ?? false,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  if (disbursement.is_sale) {
    const { error: incomeError } = await supabase
      .from("transactions")
      .update({ amount: values.amount, occurred_on: values.occurredOn })
      .eq("loan_payment_id", id);
    if (incomeError) throw new Error(incomeError.message);
  } else if (Number(disbursement.interest_rate) > 0) {
    await syncInterestIncomes(supabase, userId, payment.disbursement_id);
  }
  revalidateLoansAndIncome();
}

export async function deleteLoanPayment(rawId: string): Promise<void> {
  const id = parseOrThrow(loanPaymentIdSchema, rawId);
  const { supabase, userId } = await requireUser();

  const { data: payment, error } = await supabase
    .from("loan_payments")
    .delete()
    .eq("id", id)
    .select("disbursement_id, loan_disbursements(interest_rate)")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (payment && Number(payment.loan_disbursements?.interest_rate ?? 0) > 0) {
    await syncInterestIncomes(supabase, userId, payment.disbursement_id);
  }
  revalidateLoansAndIncome();
}

export async function updateLoanDisbursement(
  rawId: string,
  rawValues: LoanDisbursementValues,
): Promise<void> {
  const id = parseOrThrow(loanDisbursementIdSchema, rawId);
  const values = parseOrThrow(loanDisbursementSchema, rawValues);
  const { supabase, userId } = await requireUser();

  const { data: row, error: fetchError } = await supabase
    .from("loan_disbursements")
    .select("loan_id, is_sale, interest_rate, loans(direction)")
    .eq("id", id)
    .single();
  if (fetchError || !row)
    throw new Error(fetchError?.message ?? "Préstamo no encontrado.");

  const { data: payments, error: paymentsError } = await supabase
    .from("loan_payments")
    .select("id, disbursement_id, amount, occurred_on, principal_only")
    .eq("disbursement_id", id);
  if (paymentsError) throw new Error(paymentsError.message);

  const paymentInputs = (payments ?? []).map((payment) => ({
    id: payment.id,
    disbursementId: payment.disbursement_id,
    amount: Number(payment.amount),
    occurredOn: payment.occurred_on,
    principalOnly: payment.principal_only,
  }));
  if (values.isSale !== row.is_sale) {
    if (paymentInputs.length > 0) {
      throw new Error("No se puede cambiar el tipo con pagos registrados.");
    }
    if (values.isSale && row.loans?.direction !== "lent") {
      throw new Error("Solo puedes registrar ventas que tú hiciste.");
    }
  }
  if (paymentInputs.some((payment) => payment.occurredOn < values.occurredOn)) {
    throw new Error("El préstamo no puede ser posterior a sus devoluciones.");
  }
  const asOf = paymentInputs.reduce(
    (latest, payment) =>
      payment.occurredOn > latest ? payment.occurredOn : latest,
    values.occurredOn,
  );
  const summary = computeLoanInterest(
    [
      {
        id,
        amount: values.amount,
        occurredOn: values.occurredOn,
        interestRate: values.interestRate,
        firstInterestOn: firstInterestDate(values),
      },
    ],
    paymentInputs,
    asOf,
  );
  if (summary.unappliedAmount > 0) {
    throw new Error("Los cambios dejarían devoluciones mayores al préstamo.");
  }

  const { error } = await supabase
    .from("loan_disbursements")
    .update({
      amount: values.amount,
      occurred_on: values.occurredOn,
      description: values.description || null,
      interest_rate: values.interestRate ?? 0,
      first_interest_on: firstInterestDate(values),
      is_sale: values.isSale,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  await syncLoanTotals(supabase, row.loan_id);
  if (values.interestRate > 0 || Number(row.interest_rate ?? 0) > 0) {
    await syncInterestIncomes(supabase, userId, id);
  }
  revalidateLoansAndIncome();
}

export async function deleteLoanDisbursement(rawId: string): Promise<void> {
  const id = parseOrThrow(loanDisbursementIdSchema, rawId);
  const { supabase } = await requireUser();

  const { data: row, error: fetchError } = await supabase
    .from("loan_disbursements")
    .select("loan_id")
    .eq("id", id)
    .single();
  if (fetchError || !row)
    throw new Error(fetchError?.message ?? "Préstamo no encontrado.");

  const { count: paymentCount, error: paymentCountError } = await supabase
    .from("loan_payments")
    .select("id", { count: "exact", head: true })
    .eq("disbursement_id", id);
  if (paymentCountError) throw new Error(paymentCountError.message);
  if ((paymentCount ?? 0) > 0) {
    throw new Error(
      "No se puede eliminar un préstamo con devoluciones registradas.",
    );
  }

  const { count, error: countError } = await supabase
    .from("loan_disbursements")
    .select("id", { count: "exact", head: true })
    .eq("loan_id", row.loan_id);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) <= 1) {
    throw new Error(
      "No se puede eliminar el único préstamo de este saldo. Elimina la cuenta.",
    );
  }

  const { error } = await supabase
    .from("loan_disbursements")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);

  await syncLoanTotals(supabase, row.loan_id);
  revalidateLoans();
}
