import Link from "next/link";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-plate text-white hover:bg-plate-deep",
  secondary: "border border-line-strong bg-sign text-asphalt hover:bg-concrete",
  quiet: "text-asphalt hover:bg-concrete-deep",
  danger: "bg-stop text-white hover:bg-stop-deep",
};
const SIZES = {
  md: "min-h-10 px-4",
  sm: "min-h-8 px-3 text-sm",
  icon: "size-10 shrink-0",
};

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

export function buttonClass({ variant = "secondary", size = "md" }: Look = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap",
    "transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55",
    VARIANTS[variant],
    SIZES[size],
  );
}

type ButtonProps = React.ComponentProps<"button"> & Look & { pending?: boolean };

/** `size="icon"` needs an `aria-label`. */
export function Button({
  variant,
  size,
  pending = false,
  disabled,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(buttonClass({ variant, size }), className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<typeof Link> & Look) {
  return <Link className={cn(buttonClass({ variant, size }), className)} {...props} />;
}
