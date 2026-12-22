import type { Metadata } from "next";
import { Page } from "@/components/ui/page";
import { requirePermission } from "@/modules/identity/session";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Mi contraseña" };

export default async function MyPasswordPage() {
  const actor = await requirePermission("account:write");
  return (
    <Page title="Mi contraseña" className="max-w-md">
      <p className="mb-5 text-ink-muted">Cuenta: {actor.email}</p>
      <PasswordForm />
    </Page>
  );
}
