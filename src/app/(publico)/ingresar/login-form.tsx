"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/page";
import { signIn } from "@/modules/identity/actions";

export function LoginForm({ secondary }: { secondary: boolean }) {
  const [state, submit, pending] = useActionState(signIn, { email: "" });
  return (
    <form action={submit} className="grid gap-4">
      <TextField
        label="Correo"
        name="email"
        type="email"
        autoComplete="username"
        defaultValue={state.email}
        required
      />
      <TextField
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Button
        type="submit"
        variant={secondary ? "secondary" : "primary"}
        pending={pending}
        className="min-h-12 text-lg"
      >
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
    </form>
  );
}
