import { useId } from "react";
import { cn } from "@/lib/cn";

const CONTROL =
  "w-full min-h-10 rounded-md border bg-sign px-3 text-asphalt placeholder:text-ink-muted disabled:bg-concrete";

type FieldProps = { label: string; hint?: string; error?: string };

function describe(id: string, { hint, error }: FieldProps) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? `${id}-note` : undefined,
  };
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={cn("text-sm", error ? "text-stop" : "text-ink-muted")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: React.ComponentProps<"input"> & FieldProps) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        className={cn(CONTROL, error ? "border-stop" : "border-line-strong", className)}
        {...describe(id, { label, hint, error })}
        {...props}
      />
    </FieldFrame>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  ...props
}: React.ComponentProps<"select"> & FieldProps) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        className={cn(CONTROL, error ? "border-stop" : "border-line-strong", className)}
        {...describe(id, { label, hint, error })}
        {...props}
      />
    </FieldFrame>
  );
}

export function CheckboxField({
  label,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { label: string }) {
  return (
    <label className="flex min-h-10 items-center gap-2.5">
      <input type="checkbox" className="size-4.5 accent-plate" {...props} />
      {label}
    </label>
  );
}
