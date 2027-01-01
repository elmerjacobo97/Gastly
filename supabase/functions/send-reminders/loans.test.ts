import {
  buildLoanMessage,
  buildLoanReminders,
  type DisbursementRow,
  type LoanPaymentRow,
  type LoanRow,
} from "./loans.ts";

const TODAY = "2026-12-23";

const loan = (overrides: Partial<LoanRow>): LoanRow => ({
  id: "lent",
  user_id: "user",
  person_name: "Richard",
  direction: "lent",
  currency: "USD",
  expected_on: TODAY,
  ...overrides,
});

const disbursement = (
  loanId: string,
  amount: number,
  interestRate = 0,
): DisbursementRow => ({
  id: `d-${loanId}`,
  loan_id: loanId,
  amount,
  occurred_on: "2026-11-23",
  interest_rate: interestRate,
  first_interest_on: null,
});

const payment = (loanId: string, amount: number): LoanPaymentRow => ({
  id: `p-${loanId}`,
  loan_id: loanId,
  disbursement_id: `d-${loanId}`,
  amount,
  occurred_on: "2026-12-01",
  principal_only: false,
});

function assertNets(actual: { net: number }[], expected: number[]) {
  const nets = JSON.stringify(actual.map((reminder) => reminder.net));
  if (nets !== JSON.stringify(expected)) throw new Error(nets);
}

Deno.test("a due loan shows what is left with interest", () => {
  assertNets(
    buildLoanReminders([loan({})], [disbursement("lent", 1000, 10)], [], TODAY),
    [1100],
  );
  assertNets(
    buildLoanReminders(
      [loan({})],
      [disbursement("lent", 1900)],
      [payment("lent", 400)],
      TODAY,
    ),
    [1500],
  );
});

Deno.test("settled loans and other dates send nothing", () => {
  assertNets(
    buildLoanReminders(
      [loan({}), loan({ id: "later", currency: "PEN", expected_on: null })],
      [disbursement("lent", 100), disbursement("later", 50)],
      [payment("lent", 100)],
      TODAY,
    ),
    [],
  );
});

Deno.test("opposite balances of the same person are netted", () => {
  assertNets(
    buildLoanReminders(
      [
        loan({}),
        loan({
          id: "borrowed",
          person_name: " richard ",
          direction: "borrowed",
          expected_on: null,
        }),
      ],
      [disbursement("lent", 100), disbursement("borrowed", 130)],
      [],
      TODAY,
    ),
    [-30],
  );
});

Deno.test("messages say who has to pay", () => {
  const reminder = {
    user_id: "user",
    personName: "Richard",
    currency: "USD",
    net: 1900,
  };
  const titles = [
    buildLoanMessage([reminder], TODAY).title,
    buildLoanMessage([{ ...reminder, net: -5 }], TODAY).title,
    buildLoanMessage([reminder, reminder], TODAY).title,
  ];
  const expected = [
    "Richard debe pagarte hoy",
    "Hoy debes pagarle a Richard",
    "2 préstamos vencen hoy",
  ];
  if (JSON.stringify(titles) !== JSON.stringify(expected)) {
    throw new Error(titles.join(" | "));
  }
});
