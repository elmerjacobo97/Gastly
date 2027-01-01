"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useEffect, useMemo, useTransition } from "react";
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
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { createCategory } from "@/features/categories/server/actions";
import {
  type CategoryValues,
  categorySchema,
} from "@/features/categories/schemas/category-schemas";
import { type CategoryType } from "@/lib/category-types";
import { unwrapAction } from "@/lib/action-result";
import { fieldErrorId, fieldErrorProps } from "@/lib/field-error";

type QuickCreateCategoryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType: CategoryType;
  initialName?: string;
  onCreated: (id: string, name: string) => void;
};

export function QuickCreateCategoryDialog({
  open,
  onOpenChange,
  defaultType,
  initialName = "",
  onCreated,
}: QuickCreateCategoryDialogProps) {
  const defaults = useMemo(
    () => ({
      name: initialName,
      type: defaultType,
      color: "slate-blue",
      icon: "tag",
      description: "",
    }),
    [initialName, defaultType],
  );

  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (open) form.reset(defaults);
  }, [open, defaults, form]);

  const selectedColor = useWatch({ control: form.control, name: "color" });
  const selectedIcon = useWatch({ control: form.control, name: "icon" });

  const [isPending, startTransition] = useTransition();

  function onSubmit(values: CategoryValues) {
    startTransition(async () => {
      try {
        const id = unwrapAction(await createCategory(values));
        toast.success("Categoría creada");
        onCreated(id, values.name);
        onOpenChange(false);
      } catch (error) {
        toast.error("No se pudo crear la categoría", {
          description:
            error instanceof Error ? error.message : "Inténtalo de nuevo.",
        });
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>
            {defaultType === "expense"
              ? "Categoría de gasto"
              : "Categoría de ingreso"}{" "}
            — se seleccionará automáticamente.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mx-4 min-h-0">
          <div className="px-4 pb-1">
            <form
              id="quick-create-category-form"
              className="flex flex-col gap-5"
              noValidate
              onSubmit={(e) => {
                e.stopPropagation();
                form.handleSubmit(onSubmit)(e);
              }}
            >
              <FieldGroup>
                <Controller
                  control={form.control}
                  name="name"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="qc-name">Nombre</FieldLabel>
                      <Input
                        {...field}
                        id="qc-name"
                        {...fieldErrorProps("qc-name", fieldState.invalid)}
                        placeholder="Ej. Comida, transporte, sueldo"
                        autoFocus
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("qc-name")}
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
                      <FieldLabel htmlFor="qc-description">
                        Qué va aquí (opcional)
                      </FieldLabel>
                      <Textarea
                        {...field}
                        {...fieldErrorProps(
                          "qc-description",
                          fieldState.invalid,
                        )}
                        id="qc-description"
                        placeholder="Ej. Pensión, almuerzos, menú diario"
                        rows={2}
                      />
                      {fieldState.invalid && (
                        <FieldError
                          id={fieldErrorId("qc-description")}
                          errors={[fieldState.error]}
                        />
                      )}
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="color"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>Color</FieldLabel>
                      <ColorPicker
                        options={CATEGORY_COLOR_OPTIONS}
                        value={selectedColor}
                        onChange={field.onChange}
                      />
                    </Field>
                  )}
                />
                <Controller
                  control={form.control}
                  name="icon"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>Ícono</FieldLabel>
                      <CategoryIconPicker
                        value={selectedIcon}
                        onChange={field.onChange}
                      />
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
            form="quick-create-category-form"
            type="submit"
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            Crear categoría
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
