import { z } from "zod";

export const PASSWORD_MIN = 10;
/** Argon2 hashes whatever it receives, so very long inputs are refused. */
const PASSWORD_MAX = 200;

const newPassword = z
  .string()
  .min(PASSWORD_MIN, `La contraseña necesita al menos ${PASSWORD_MIN} caracteres.`)
  .max(PASSWORD_MAX, "La contraseña es demasiado larga.");

const name = z
  .string()
  .trim()
  .min(1, "Escribe el nombre.")
  .max(80, "El nombre puede tener hasta 80 caracteres.");

const role = z.enum(["ADMIN", "OPERATOR", "VIEWER"], "Elige un rol.");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Escribe tu correo.").max(200),
  password: z.string().min(1, "Escribe tu contraseña.").max(PASSWORD_MAX),
});

export const createUserSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.")),
  role,
  password: newPassword,
});

export const updateUserSchema = z.object({
  id: z.uuid(),
  name,
  role,
  active: z.boolean(),
});

export const resetPasswordSchema = z.object({ id: z.uuid(), password: newPassword });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Escribe tu contraseña actual.").max(PASSWORD_MAX),
    password: newPassword,
    repeat: z.string(),
  })
  .refine((value) => value.password === value.repeat, {
    path: ["repeat"],
    message: "Las dos contraseñas nuevas no coinciden.",
  });
