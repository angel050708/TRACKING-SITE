import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/page";

/** The general error and the submit button that close every form. */
export function FormFooter({
  error,
  pending,
  label,
}: {
  error?: string;
  pending: boolean;
  label: string;
}) {
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="primary" pending={pending} className="justify-self-end">
        {label}
      </Button>
    </>
  );
}
