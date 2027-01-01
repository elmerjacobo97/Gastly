"use client";

import { type Control, Controller } from "react-hook-form";

import { ColorPicker } from "@/components/color-picker";
import { CurrencyField } from "@/components/currency-field";
import { DatePicker } from "@/components/date-picker";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Textarea } from "@/components/ui/textarea";
import {
  EVENT_COLORS,
  type EventValues,
} from "@/features/events/schemas/event-schemas";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type EventFormFieldsProps = {
  control: Control<EventValues>;
  idPrefix: string;
};

export function EventFormFields({ control, idPrefix }: EventFormFieldsProps) {
  return (
    <FieldGroup>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={`${idPrefix}-name`}>Nombre</FieldLabel>
            <Input
              {...field}
              id={`${idPrefix}-name`}
              {...fieldErrorProps(`${idPrefix}-name`, fieldState.invalid)}
              placeholder="Ej. Tour Pacasmayo, Viaje Oxapampa, Mudanza"
            />
            {fieldState.invalid && (
              <FieldError
                id={fieldErrorId(`${idPrefix}-name`)}
                errors={[fieldState.error]}
              />
            )}
          </Field>
        )}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
        <Controller
          control={control}
          name="budgetAmount"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${idPrefix}-budget`}>
                Presupuesto{" "}
                <span className="text-muted-foreground">(opcional)</span>
              </FieldLabel>
              <NumberInput
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ?? ""}
                onChange={(e) => field.onChange(e.target.value)}
                id={`${idPrefix}-budget`}
                {...fieldErrorProps(`${idPrefix}-budget`, fieldState.invalid)}
                inputMode="decimal"
                min="0"
                placeholder="Sin límite"
                step="0.01"
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId(`${idPrefix}-budget`)}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="currency"
          render={({ field, fieldState }) => (
            <CurrencyField
              id={`${idPrefix}-currency`}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          control={control}
          name="startDate"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${idPrefix}-start`}>
                Inicio <span className="text-muted-foreground">(opcional)</span>
              </FieldLabel>
              <DatePicker
                id={`${idPrefix}-start`}
                value={field.value ?? ""}
                onChange={field.onChange}
                {...fieldErrorProps(`${idPrefix}-start`, fieldState.invalid)}
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId(`${idPrefix}-start`)}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
        <Controller
          control={control}
          name="endDate"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${idPrefix}-end`}>
                Fin <span className="text-muted-foreground">(opcional)</span>
              </FieldLabel>
              <DatePicker
                id={`${idPrefix}-end`}
                value={field.value ?? ""}
                onChange={field.onChange}
                {...fieldErrorProps(`${idPrefix}-end`, fieldState.invalid)}
              />
              {fieldState.invalid && (
                <FieldError
                  id={fieldErrorId(`${idPrefix}-end`)}
                  errors={[fieldState.error]}
                />
              )}
            </Field>
          )}
        />
      </div>

      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <Field>
            <FieldLabel>Color</FieldLabel>
            <ColorPicker
              options={EVENT_COLORS}
              value={field.value}
              onChange={field.onChange}
            />
          </Field>
        )}
      />

      <Controller
        control={control}
        name="description"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={`${idPrefix}-description`}>
              Notas <span className="text-muted-foreground">(opcional)</span>
            </FieldLabel>
            <Textarea
              {...field}
              id={`${idPrefix}-description`}
              {...fieldErrorProps(
                `${idPrefix}-description`,
                fieldState.invalid,
              )}
              placeholder="Detalles del viaje, proyecto o evento"
              rows={2}
            />
            {fieldState.invalid && (
              <FieldError
                id={fieldErrorId(`${idPrefix}-description`)}
                errors={[fieldState.error]}
              />
            )}
          </Field>
        )}
      />
    </FieldGroup>
  );
}
