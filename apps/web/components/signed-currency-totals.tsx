import {
  CURRENCY_CODES,
  formatCurrency,
  type CurrencyTotals,
} from "@/lib/format";

type SignedCurrencyTotalsProps = {
  totals: CurrencyTotals;
  showPlus?: boolean;
};

export function SignedCurrencyTotals({
  totals,
  showPlus = false,
}: SignedCurrencyTotalsProps) {
  const codes = CURRENCY_CODES.filter((code) => totals[code] !== undefined);
  if (codes.length === 0) return formatCurrency(0);

  return (
    <span className="inline-flex flex-wrap gap-x-5">
      {codes.map((code) => {
        const amount = totals[code] ?? 0;
        return (
          <span
            key={code}
            className={
              amount < 0
                ? "whitespace-nowrap text-destructive"
                : "whitespace-nowrap"
            }
          >
            {showPlus && amount > 0 && "+"}
            {formatCurrency(amount, code)}
          </span>
        );
      })}
    </span>
  );
}
