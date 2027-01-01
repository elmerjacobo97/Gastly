import "server-only";

import { unstable_rethrow } from "next/navigation";

import { type ActionResult, UserError } from "@/lib/action-result";

const UNEXPECTED_ERROR =
  "Tuvimos un problema y no se completó la acción. Inténtalo de nuevo.";

/** Runs a Server Action and returns its failures instead of throwing them. */
export async function runAction<T>(
  action: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await action() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) {
      if (error.cause) console.error(error.message, error.cause);
      return { ok: false, error: error.message };
    }
    console.error("Server Action failed:", error);
    return { ok: false, error: UNEXPECTED_ERROR };
  }
}
