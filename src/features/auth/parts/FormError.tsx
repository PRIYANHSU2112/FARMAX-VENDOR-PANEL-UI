/** The one error line of an auth form. */
export function FormError({ error }: { error: string | null }) {
  if (error === null) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      {error}
    </p>
  );
}
