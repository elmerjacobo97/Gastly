"use client";

import { PlusIcon } from "lucide-react";
import { useId } from "react";

import { CategoryCombobox } from "@/components/category-combobox";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { type Category } from "@/lib/category-types";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type TransactionCategoryFieldProps = {
  categories: Category[];
  value: string;
  invalid: boolean;
  error?: { message?: string };
  onChange: (value: string) => void;
  onCreate: () => void;
};

export function TransactionCategoryField({
  categories,
  value,
  invalid,
  error,
  onChange,
  onCreate,
}: TransactionCategoryFieldProps) {
  const id = useId();

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>Categoría</FieldLabel>
      <div className="flex gap-2">
        <CategoryCombobox
          categories={categories}
          value={value}
          onChange={onChange}
          valueKey="name"
          id={id}
          {...fieldErrorProps(id, invalid)}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Crear categoría"
          onClick={onCreate}
        >
          <PlusIcon className="size-4" />
        </Button>
      </div>
      {invalid && (
        <FieldError id={fieldErrorId(id)} errors={error ? [error] : []} />
      )}
    </Field>
  );
}
