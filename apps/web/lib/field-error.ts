export function fieldErrorId(fieldId: string) {
  return `${fieldId}-error`;
}

/** Links a control with its error text, so screen readers read both. */
export function fieldErrorProps(fieldId: string, invalid: boolean) {
  return {
    "aria-invalid": invalid,
    "aria-describedby": invalid ? fieldErrorId(fieldId) : undefined,
  };
}
