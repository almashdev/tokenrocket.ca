// Loading screens shaped like the content (never a bare spinner): the brand loader, text lines, cards and a table.
// Pure markup and CSS (see globals.css, "Motion and skeletons"); safe in a server component and in loading.tsx.
export function BrandLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <svg className="logo-line" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" focusable="false">
        <path pathLength="1" d="M32 6 C42 13 48 26 48 38 L48 52 L32 58 L16 52 L16 38 C16 26 22 13 32 6Z" /><circle pathLength="1" cx="32" cy="33" r="8" /><path pathLength="1" d="M16 40 L6 54 L18 49 M48 40 L58 54 L46 49" />
      </svg>
      <span className="sr">{label}</span>
    </div>
  );
}
export const SkelLines = ({ n = 3 }: { n?: number }) => <div className="skel-lines" aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} className="skel" style={{ width: `${92 - i * 14}%` }} />)}</div>;
export const SkelCard = () => <div className="card skel-card" aria-hidden="true"><span className="skel skel-title" /><SkelLines n={3} /></div>;
export const SkelTable = ({ rows = 6 }: { rows?: number }) => <div className="scroll skel-table" aria-hidden="true">{Array.from({ length: rows }, (_, i) => <span key={i} className="skel skel-row" style={{ animationDelay: `${i * 40}ms` }} />)}</div>;
/** A whole page while its data loads: a title, then cards or a table. */
export function PageSkeleton({ table = false }: { table?: boolean }) {
  return (<div aria-busy="true"><BrandLoader /><span className="skel skel-h1" aria-hidden="true" />{table ? <SkelTable /> : <div className="stack"><SkelCard /><SkelCard /></div>}</div>);
}
