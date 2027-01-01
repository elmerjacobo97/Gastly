import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";

type PrincipalOnlyFieldProps = {
  checked: boolean;
  id: string;
  onCheckedChange: (checked: boolean) => void;
};

export function PrincipalOnlyField({
  checked,
  id,
  onCheckedChange,
}: PrincipalOnlyFieldProps) {
  return (
    <Field orientation="horizontal">
      <Checkbox
        aria-describedby={`${id}-description`}
        checked={checked}
        id={id}
        onCheckedChange={onCheckedChange}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>Solo capital</FieldLabel>
        <FieldDescription id={`${id}-description`}>
          No descuenta interés; el interés queda pendiente.
        </FieldDescription>
      </FieldContent>
    </Field>
  );
}
