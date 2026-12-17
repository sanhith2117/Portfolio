interface DNAProgressHelixProps {
  progress: number;
}

const HELIX_STEPS = 12;

export function DNAProgressHelix({ progress }: DNAProgressHelixProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);

  const strandAPoints: string[] = [];
  const strandBPoints: string[] = [];
  const rungs: Array<{ x: number; y1: number; y2: number; active: boolean }> = [];

  for (let i = 0; i <= HELIX_STEPS; i++) {
    const t = i / HELIX_STEPS;
    const x = 6 + t * 104;
    const phase = t * Math.PI * 3.0;
    const y1 = 11 + Math.sin(phase) * 6.5;
    const y2 = 11 - Math.sin(phase) * 6.5;
    strandAPoints.push(`${x.toFixed(1)},${y1.toFixed(1)}`);
    strandBPoints.push(`${x.toFixed(1)},${y2.toFixed(1)}`);
    if (i > 0 && i < HELIX_STEPS) {
      rungs.push({ x, y1, y2, active: t <= clamped + 0.02 });
    }
  }

  return (
    <div
      className="dna-progress-wrap"
      role="progressbar"
      aria-label="Scroll progress through Living Genome"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <svg
        className="dna-progress-svg"
        viewBox="0 0 116 22"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="dna-progress-clip">
            <rect x="0" y="0" width={Math.max(4, clamped * 116)} height="22" />
          </clipPath>
        </defs>

        {/* Base dim helix */}
        <polyline
          fill="none"
          stroke="rgba(137, 189, 165, 0.25)"
          strokeWidth="1.25"
          points={strandAPoints.join(' ')}
        />
        <polyline
          fill="none"
          stroke="rgba(137, 189, 165, 0.18)"
          strokeWidth="1.25"
          points={strandBPoints.join(' ')}
        />
        {rungs.map((r, idx) => (
          <line
            key={idx}
            x1={r.x}
            y1={r.y1}
            x2={r.x}
            y2={r.y2}
            stroke={r.active ? 'rgba(92, 242, 176, 0.55)' : 'rgba(137, 189, 165, 0.16)'}
            strokeWidth="1"
          />
        ))}

        {/* Illuminated progress strand */}
        <g clipPath="url(#dna-progress-clip)">
          <polyline
            fill="none"
            stroke="#5CF2B0"
            strokeWidth="1.6"
            points={strandAPoints.join(' ')}
          />
          <polyline
            fill="none"
            stroke="#89BDA5"
            strokeWidth="1.3"
            points={strandBPoints.join(' ')}
          />
        </g>

        {/* Current progress node */}
        <circle
          cx={6 + clamped * 104}
          cy={11 + Math.sin(clamped * Math.PI * 3.0) * 6.5}
          r="2.6"
          fill="#5CF2B0"
        />
      </svg>
      <span className="dna-progress-pct">{pct}%</span>
    </div>
  );
}
