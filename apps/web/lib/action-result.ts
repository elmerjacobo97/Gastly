export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; error: string };

/** An expected failure whose message is written for the user. */
export class UserError extends Error {
  name = "UserError";
}

/**
 * Next.js hides the message of an error thrown by a Server Action in
 * production, so actions return it and the browser throws it again.
 */
export function unwrapAction<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
