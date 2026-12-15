import "server-only";

import { createClient } from "@/lib/supabase/server";
import { type Category, type CategoryType } from "@/lib/category-types";

type CategoryRow = {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  description: string | null;
  created_at: string;
};

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
    icon: row.icon,
    description: row.description ?? "",
    createdAt: row.created_at,
  };
}

export async function getCategories(type?: CategoryType) {
  const supabase = await createClient();
  let query = supabase
    .from("categories")
    .select("id, name, type, color, icon, description, created_at")
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (type) query = query.eq("type", type);

  const { data, error } = await query.overrideTypes<
    CategoryRow[],
    { merge: false }
  >();

  if (error) {
    throw new Error(error.message);
  }

  return data.map(mapCategory);
}
