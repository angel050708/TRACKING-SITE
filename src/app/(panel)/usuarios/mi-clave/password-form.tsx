"use client";

import { useState } from "react";
import { FormFooter } from "@/app/(panel)/flota/_components/form-footer";
import { useActionForm } from "@/app/(panel)/flota/_components/use-action-form";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/page";
import { changeOwnPassword } from "@/modules/identity/actions";
import { PASSWORD_MIN } from "@/modules/identity/schemas";

export function PasswordForm() {
  const [done, setDone] = useState(false);
  const form = useActionForm(
    (data) => changeOwnPassword(Object.fromEntries(data)),
    (_data, element) => {
      element.reset();
      setDone(true);
    },
  );

  return (
    // `method="post"` keeps the passwords out of the address if this is sent before the page is ready.
    <form
      method="post"
      onSubmit={form.onSubmit}
      onChange={() => setDone(false)}
      className="grid gap-4"
    >
      <TextField
        label="Contraseña actual"
        name="current"
        type="password"
        autoComplete="current-password"
        error={form.fieldError("current")}
        required
      />
      <TextField
        label="Contraseña nueva"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        hint={`Al menos ${PASSWORD_MIN} caracteres.`}
        error={form.fieldError("password")}
        required
      />
      <TextField
        label="Repite la contraseña nueva"
        name="repeat"
        type="password"
        autoComplete="new-password"
        error={form.fieldError("repeat")}
        required
      />
      {done && (
        <Notice tone="success">
          Contraseña cambiada. Las sesiones abiertas en otros equipos se cerraron.
        </Notice>
      )}
      <FormFooter error={form.error} pending={form.pending} label="Cambiar contraseña" />
    </form>
  );
}
