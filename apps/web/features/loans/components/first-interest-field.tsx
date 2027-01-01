import { type FieldError as FormFieldError } from "react-hook-form";

import { DatePicker } from "@/components/date-picker";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type FirstInterestFieldProps = {
  error: FormFieldError | undefined;
  id: string;
  onChange: (value: string) => void;
  value: string | undefined;
};

export function FirstInterestField({
  error,
  id,
  onChange,
  value,
}: FirstInterestFieldProps) {
  const invalid = Boolean(error);

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>
        Fecha del primer interés{" "}
        <span className="font-normal text-muted-foreground">(opc.)</span>
      </FieldLabel>
      <DatePicker
        id={id}
        value={value ?? ""}
        onChange={onChange}
        placeholder="Un mes después del préstamo"
        {...fieldErrorProps(id, invalid)}
      />
      <FieldDescription>Luego se suma cada mes, el mismo día.</FieldDescription>
      {invalid && <FieldError id={fieldErrorId(id)} errors={[error]} />}
    </Field>
  );
}
