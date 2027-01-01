"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { parseOrThrow } from "@/lib/validation";
import {
  categoryIdSchema,
  categorySchema,
  categoryUpdateSchema,
  type CategoryValues,
} from "@/features/categories/schemas/category-schemas";
import { type ActionResult, UserError } from "@/lib/action-result";
import { runAction } from "@/lib/run-action";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new UserError("Debes iniciar sesión para gestionar categorías.");
  }

  return { supabase, userId: user.id };
}

function revalidateCategories() {
  revalidatePath("/settings");
  revalidatePath("/transactions");
  revalidatePath("/");
}

export async function createCategory(
  rawValues: CategoryValues,
): Promise<ActionResult<string>> {
  return runAction(async () => {
    const values = parseOrThrow(categorySchema, rawValues);
    const { supabase, userId } = await requireUser();

    const { data, error } = await supabase
      .from("categories")
      .insert({
        user_id: userId,
        name: values.name,
        type: values.type,
        color: values.color,
        icon: values.icon,
        description: values.description || null,
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new UserError("Ya existe una categoría con ese nombre y tipo.");
      }

      throw new Error(error.message);
    }

    revalidateCategories();
    return data.id;
  });
}

export async function updateCategory(
  rawId: string,
  rawValues: Pick<CategoryValues, "name" | "color" | "icon" | "description">,
): Promise<ActionResult> {
  return runAction(async () => {
    const id = parseOrThrow(categoryIdSchema, rawId);
    const values = parseOrThrow(categoryUpdateSchema, rawValues);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("categories")
      .update({
        name: values.name,
        color: values.color,
        icon: values.icon,
        description: values.description || null,
      })
      .eq("id", id);

    if (error) {
      if (error.code === "23505") {
        throw new UserError("Ya existe una categoría con ese nombre.");
      }
      throw new Error(error.message);
    }

    revalidateCategories();
  });
}

export async function deleteCategory(
  rawCategoryId: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const categoryId = parseOrThrow(categoryIdSchema, rawCategoryId);
    const { supabase } = await requireUser();

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", categoryId);

    if (error) {
      throw new Error(error.message);
    }

    revalidateCategories();
  });
}
