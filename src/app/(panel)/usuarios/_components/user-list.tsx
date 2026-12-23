"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { FormFooter } from "@/app/(panel)/flota/_components/form-footer";
import { useActionForm } from "@/app/(panel)/flota/_components/use-action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CheckboxField, SelectField, TextField } from "@/components/ui/field";
import { Table, Td, Th } from "@/components/ui/table";
import { createUser, resetPassword, updateUser } from "@/modules/identity/actions";
import { ROLE_LABELS } from "@/modules/identity/domain";
import type { UserRow } from "@/modules/identity/queries";
import { PASSWORD_MIN } from "@/modules/identity/schemas";

const PASSWORD_HINT = `Al menos ${PASSWORD_MIN} caracteres. Compártela con la persona.`;

/** With a `user` it edits; without one it creates, which also needs the email and first password. */
function UserForm({ user, onDone }: { user?: UserRow; onDone: () => void }) {
  const form = useActionForm((data) => {
    const input = Object.fromEntries(data);
    if (!user) return createUser(input);
    return updateUser({ ...input, id: user.id, active: data.get("active") === "on" });
  }, onDone);

  return (
    <form onSubmit={form.onSubmit} className="grid gap-4">
      <TextField
        label="Nombre"
        name="name"
        defaultValue={user?.name}
        error={form.fieldError("name")}
        required
      />
      {!user && (
        <TextField
          label="Correo"
          name="email"
          type="email"
          autoComplete="off"
          error={form.fieldError("email")}
          required
        />
      )}
      <SelectField
        label="Rol"
        name="role"
        defaultValue={user?.role ?? "OPERATOR"}
        hint="El operador ve todo; solo el administrador edita la flota y los usuarios."
        error={form.fieldError("role")}
      >
        <option value="VIEWER">{ROLE_LABELS.VIEWER}</option>
        <option value="OPERATOR">{ROLE_LABELS.OPERATOR}</option>
        <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
      </SelectField>
      {user ? (
        <CheckboxField label="Puede ingresar" name="active" defaultChecked={user.active} />
      ) : (
        <TextField
          label="Contraseña inicial"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          hint={PASSWORD_HINT}
          error={form.fieldError("password")}
          required
        />
      )}
      <FormFooter error={form.error} pending={form.pending} label="Guardar usuario" />
    </form>
  );
}

function ResetForm({ user, onDone }: { user: UserRow; onDone: () => void }) {
  const form = useActionForm(
    (data) => resetPassword({ id: user.id, password: data.get("password") }),
    onDone,
  );
  return (
    <form onSubmit={form.onSubmit} className="grid gap-4">
      <TextField
        label="Contraseña nueva"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        hint={PASSWORD_HINT}
        error={form.fieldError("password")}
        required
      />
      <FormFooter error={form.error} pending={form.pending} label="Cambiar contraseña" />
    </form>
  );
}

type Open = { form: "create" } | { form: "edit" | "password"; user: UserRow };

export function UserList({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        <ButtonLink href="/usuarios/mi-clave">Cambiar mi contraseña</ButtonLink>
        <Button variant="primary" onClick={() => setOpen({ form: "create" })}>
          <Plus className="size-4" aria-hidden />
          Agregar usuario
        </Button>
      </div>
      <Table label="Usuarios">
        <thead>
          <tr>
            <Th>Nombre</Th>
            <Th>Correo</Th>
            <Th>Rol</Th>
            <Th>Estado</Th>
            <Th>
              <span className="sr-only">Acciones</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <Td className="font-semibold">
                {user.name}
                {user.id === currentUserId && (
                  <span className="font-normal text-ink-muted"> (tú)</span>
                )}
              </Td>
              <Td>{user.email}</Td>
              <Td>{ROLE_LABELS[user.role]}</Td>
              <Td>{user.active ? "Activo" : "Desactivado"}</Td>
              <Td>
                <div className="flex justify-end gap-2">
                  <Button size="sm" onClick={() => setOpen({ form: "edit", user })}>
                    Editar
                  </Button>
                  {user.id !== currentUserId && (
                    <Button
                      size="sm"
                      variant="quiet"
                      onClick={() => setOpen({ form: "password", user })}
                    >
                      Cambiar contraseña
                    </Button>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      {open?.form === "create" && (
        <Dialog open onOpenChange={close} title="Agregar usuario">
          <UserForm onDone={close} />
        </Dialog>
      )}
      {open?.form === "edit" && (
        <Dialog
          open
          onOpenChange={close}
          title={`Editar a ${open.user.name}`}
          description="Si cambias el rol o le quitas el ingreso, se cierran sus sesiones."
        >
          <UserForm user={open.user} onDone={close} />
        </Dialog>
      )}
      {open?.form === "password" && (
        <Dialog
          open
          onOpenChange={close}
          title={`Contraseña de ${open.user.name}`}
          description="Se cierran sus sesiones y tendrá que ingresar con la nueva."
        >
          <ResetForm user={open.user} onDone={close} />
        </Dialog>
      )}
    </div>
  );
}
