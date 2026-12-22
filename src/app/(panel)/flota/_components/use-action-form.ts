"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/platform/action-result";

type Failure = Extract<ActionResult, { ok: false }>;

/** Submits a form to a Server Action and keeps what to show when it is refused. */
export function useActionForm<T>(
  send: (form: FormData) => Promise<ActionResult<T>>,
  onDone: (data: T, form: HTMLFormElement) => void,
) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Failure>();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    startTransition(async () => {
      const result = await send(values);
      setFailure(result.ok ? undefined : result);
      if (result.ok) onDone(result.data, form);
    });
  }

  return {
    pending,
    onSubmit,
    error: failure && !failure.fieldErrors ? failure.error : undefined,
    fieldError: (field: string) => failure?.fieldErrors?.[field],
  };
}
