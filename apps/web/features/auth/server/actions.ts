"use server";

import { redirect } from "next/navigation";

import {
  type ChangePasswordValues,
  type LoginValues,
  changePasswordSchema,
  loginSchema,
} from "@/features/auth/schemas/auth-schemas";
import { resolveSafePath } from "@/lib/private-routes";
import { createClient } from "@/lib/supabase/server";

type AuthActionResult = {
  error: string;
};

// Supabase writes its messages in English.
function signInErrorMessage(error: { code?: string }) {
  switch (error.code) {
    case "invalid_credentials":
      return "El correo o la contraseña no son correctos.";
    case "over_request_rate_limit":
      return "Hiciste muchos intentos. Espera unos minutos.";
    default:
      console.error("Sign in failed:", error);
      return "No pudimos iniciar tu sesión. Inténtalo de nuevo.";
  }
}

function redirectToSafePath(next: string | undefined): never {
  redirect(resolveSafePath(next));
}

export async function signIn(
  values: LoginValues,
  nextPath?: string,
): Promise<AuthActionResult | undefined> {
  const parsedValues = loginSchema.safeParse(values);

  if (!parsedValues.success) {
    return {
      error: parsedValues.error.issues[0]?.message ?? "Datos inválidos.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsedValues.data);

  if (error) {
    return { error: signInErrorMessage(error) };
  }

  redirectToSafePath(nextPath);
}

export async function changePassword(
  values: ChangePasswordValues,
): Promise<AuthActionResult | undefined> {
  const parsed = changePasswordSchema.safeParse(values);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return { error: "Sesión expirada. Inicia sesión nuevamente." };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (signInError) {
    return { error: "Contraseña actual incorrecta." };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updateError) {
    console.error("Password update failed:", updateError);
    return {
      error:
        updateError.code === "same_password"
          ? "La contraseña nueva debe ser distinta de la actual."
          : "No se pudo cambiar la contraseña. Inténtalo de nuevo.",
    };
  }
}

export async function signOut() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  redirect("/login");
}
