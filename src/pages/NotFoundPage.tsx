export function NotFoundPage({ onBackHome }: { onBackHome: () => void }) {
  return (
    <main
      id="main-content"
      className="genome-container"
      style={{
        minHeight: '100svh',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        paddingTop: '96px',
        paddingBottom: '64px',
      }}
    >
      <div style={{ maxWidth: '520px', display: 'grid', gap: '20px', justifyItems: 'center' }}>
        <div className="eyebrow-label">
          <span className="eyebrow-dot" aria-hidden="true" />
          <span>404 — Unmapped Sequence</span>
        </div>
        <h1 className="font-display" style={{ margin: 0, fontSize: 'clamp(2.5rem, 6vw, 4.2rem)', fontWeight: 400 }}>
          Nothing grew here yet.
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          The path you followed does not map to a chapter or project in LIVING GENOME.
        </p>
        <button type="button" className="hero-primary-btn" onClick={onBackHome}>
          Return to Origin Seed
        </button>
      </div>
    </main>
  );
}
