/** A small pixel spinner for while the first data is on its way. */
export function Loader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="kz-loader" role="status">
      <span className="kz-spin" aria-hidden />
      <span>{label}…</span>
    </div>
  );
}
