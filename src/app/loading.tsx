export default function Loading() {
  return (
    <div className="route-loading" role="status">
      <div>
        <i aria-hidden="true" /> Loading EduShare…
      </div>
      <div className="placeholder-row" aria-hidden="true" />
      <div className="placeholder-grid" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
