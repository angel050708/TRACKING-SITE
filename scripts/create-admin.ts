import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hashPassword } from "../src/platform/auth/password";
import { getDb } from "../src/platform/db";

// Creates an administrator, or gives an existing account a new password and administrator access.
// Usage: tsx scripts/create-admin.ts correo@ejemplo.com "Nombre"

const input = z.tuple([z.email(), z.string().trim().min(1).max(80)]);

async function main() {
  const parsed = input.safeParse(process.argv.slice(2));
  if (!parsed.success) throw new Error('Uso: create-admin correo@ejemplo.com "Nombre"');
  const [typedEmail, name] = parsed.data;
  const email = typedEmail.toLowerCase();
  const password = randomBytes(15).toString("base64url");
  const data = {
    name,
    role: "ADMIN",
    active: true,
    passwordHash: await hashPassword(password),
  } as const;
  const db = getDb();
  await db.$transaction([
    db.user.upsert({ where: { email }, create: { email, ...data }, update: data }),
    db.session.deleteMany({ where: { user: { email } } }),
  ]);
  await db.$disconnect();
  console.log(`Administrador listo: ${email}`);
  console.log(`Contraseña (solo se muestra ahora, cámbiala al entrar): ${password}`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
