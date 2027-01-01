"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Controller, useForm, useWatch } from "react-hook-form";

import { CATEGORY_COLOR_OPTIONS } from "@/components/category-icon-data";
import { CategoryIconPicker } from "@/components/category-icon-picker";
import { ColorPicker } from "@/components/color-picker";
import { Button } from "@/components/ui/button";
import { DialogContent } from "@/components/dialog-content";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { createCategory } from "@/features/categories/server/actions";
import {
  type CategoryValues,
  categorySchema,
} from "@/features/categories/schemas/category-schemas";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

const EMPTY_DEFAULTS: CategoryValues = {
  name: "",
  type: "expense",
  color: "slate-blue",
  icon: "tag",
  description: "",
};

export function CreateCategoryDialog() {
  const [open, setOpen] = useState(false);

  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: EMPTY_DEFAULTS,
  });

  const selectedColor = useWatch({ control: form.control, name: "color" });
  const selectedIcon = useWatch({ control: form.control, name: "icon" });

  const [isPending, startTransition] = useTransition();

  function onSubmit(values: CategoryValues) {
    startTransition(async () => {
      try {
        unwrapAction(await createCategory(values));
        toast.success("Categoría creada");
        form.reset(EMPTY_DEFAULTS);
        setOpen(false);
      } catch (error) {
        toast.error("No se pudo crear la categoría", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        <span className="hidden sm:inline">Nueva categoría</span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>
            Crea una categoría para clasificar tus gastos o ingresos.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <form
              className="flex flex-col gap-5"
              id="create-category-form"
              noValidate
              onSubmit={form.handleSubmit(onSubmit)}
            >
              <FieldGroup>
                <Controller
                  control={form.control}
                  name="name"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="category-name">Nombre</FieldLabel>
                      <Input
                        {...field}
                        {...fieldErrorProps(
                          "category-name",
                          fieldState.invalid,
                        )}
                        id="category-name"
                        placeholder="Ej. Comida, sueldo, transporte"
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("category-name")}
                          errors={[fieldState.error]}
                        />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="description"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="category-description">
                        Qué va aquí (opcional)
                      </FieldLabel>
                      <Textarea
                        {...field}
                        {...fieldErrorProps(
                          "category-description",
                          fieldState.invalid,
                        )}
                        id="category-description"
                        placeholder="Ej. Pensión, almuerzos, menú diario"
                        rows={2}
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("category-description")}
                          errors={[fieldState.error]}
                        />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="type"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="category-type">Tipo</FieldLabel>
                      <NativeSelect
                        {...field}
                        {...fieldErrorProps(
                          "category-type",
                          fieldState.invalid,
                        )}
                        className="w-full"
                        id="category-type"
                      >
                        <NativeSelectOption value="expense">
                          Gasto
                        </NativeSelectOption>
                        <NativeSelectOption value="income">
                          Ingreso
                        </NativeSelectOption>
                      </NativeSelect>
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("category-type")}
                          errors={[fieldState.error]}
                        />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="color"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel>Color</FieldLabel>
                      <ColorPicker
                        options={CATEGORY_COLOR_OPTIONS}
                        value={selectedColor}
                        onChange={field.onChange}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="icon"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel>Icono</FieldLabel>
                      <CategoryIconPicker
                        value={selectedIcon}
                        onChange={field.onChange}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
            </form>
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={isPending}
            form="create-category-form"
            type="submit"
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Guardar categoría
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
