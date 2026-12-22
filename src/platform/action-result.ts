import { AppError, toPublicError, ValidationError } from "./errors";

/** What a form receives from its Server Action. */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Runs a Server Action body and turns thrown errors into a result the form can show. */
export async function runAction<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    // redirect() and notFound() work by throwing; Next must see them.
    if (typeof (error as { digest?: unknown } | null)?.digest === "string") throw error;
    if (!(error instanceof AppError)) console.error(error);
    const result: ActionResult<T> = { ok: false, error: toPublicError(error).message };
    if (error instanceof ValidationError) {
      result.fieldErrors = Object.fromEntries(error.issues.map((i) => [i.path, i.message]));
    }
    return result;
  }
}
