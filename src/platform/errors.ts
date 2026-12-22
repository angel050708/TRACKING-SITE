export type FieldIssue = { path: string; message: string };

/** Base error: `message` is internal, `publicMessage` is safe to show users. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    readonly publicMessage: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The requested resource does not exist (404). */
export class NotFoundError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super("NOT_FOUND", 404, "No se encontró el recurso solicitado", message, options);
  }
}

/** The actor is not allowed to do this (403). */
export class ForbiddenError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super("FORBIDDEN", 403, "No tienes permiso para realizar esta acción", message, options);
  }
}

/** The input failed validation (400); carries the per-field issues. */
export class ValidationError extends AppError {
  constructor(
    message: string,
    readonly issues: FieldIssue[],
    options?: ErrorOptions,
  ) {
    super("VALIDATION", 400, "Los datos enviados no son válidos", message, options);
  }
}

/** The request conflicts with the current state (409); `publicMessage` says why in words the user can act on. */
export class ConflictError extends AppError {
  constructor(message: string, options?: ErrorOptions & { publicMessage?: string }) {
    super(
      "CONFLICT",
      409,
      options?.publicMessage ?? "La operación entra en conflicto con el estado actual",
      message,
      options,
    );
  }
}

export function isDatabaseBusy(error: unknown): boolean {
  const details = error as { code?: unknown; message?: unknown; meta?: { error?: unknown } } | null;
  const reason = details?.meta?.error ?? details?.message;
  const message = typeof reason === "string" ? reason : "";
  return (
    details?.code === "P2024" ||
    (details?.code === "P2028" &&
      message.includes("Unable to start a transaction in the given time")) ||
    message.includes("timeout exceeded when trying to connect") ||
    message.includes("Connection terminated due to connection timeout")
  );
}

/** Maps any thrown value to a response-safe shape, never leaking internal messages. */
export function toPublicError(err: unknown): { code: string; message: string; status: number } {
  if (err instanceof AppError && err.httpStatus < 500) {
    return { code: err.code, message: err.publicMessage, status: err.httpStatus };
  }
  if (isDatabaseBusy(err)) {
    return {
      code: "UNAVAILABLE",
      message: "El servicio está ocupado. Intenta de nuevo en unos segundos.",
      status: 503,
    };
  }
  return { code: "INTERNAL", message: "Ocurrió un error inesperado", status: 500 };
}
