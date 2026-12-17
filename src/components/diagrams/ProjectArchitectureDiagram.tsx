import { useEffect, useRef, useState } from 'react';
import { useExperience } from '../../context/ExperienceContext';

interface DiagramNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
}

interface DiagramEdge {
  from: string;
  to: string;
  label: string;
}

interface DiagramSpec {
  title: string;
  accentColor: string;
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
}

const ARCHITECTURE_SPECS: Record<string, DiagramSpec> = {
  phenopredict: {
    title: 'Phenotype Prediction Pipeline (Observed Stack)',
    accentColor: '#5CF2B0',
    nodes: [
      { id: 'ui', label: 'React Client', sublabel: 'Result Visualization', x: 80, y: 120 },
      { id: 'api', label: 'FastAPI Layer', sublabel: 'REST Endpoints', x: 280, y: 120 },
      { id: 'prep', label: 'Scikit-learn', sublabel: 'Feature Pipeline', x: 480, y: 70 },
      { id: 'model', label: 'XGBoost', sublabel: 'Trait Inference', x: 480, y: 175 },
    ],
    edges: [
      { from: 'ui', to: 'api', label: 'HTTP / JSON' },
      { from: 'api', to: 'prep', label: 'Input Vector' },
      { from: 'prep', to: 'model', label: 'Transform' },
      { from: 'model', to: 'api', label: 'Prediction' },
    ],
  },
  garuda: {
    title: 'GARUDA Platform Architecture',
    accentColor: '#D9AC63',
    nodes: [
      { id: 'web', label: 'React + TS', sublabel: 'Role Portals', x: 75, y: 120 },
      { id: 'edge', label: 'Nginx / AWS', sublabel: 'Docker Proxy', x: 235, y: 120 },
      { id: 'api', label: 'FastAPI Core', sublabel: 'QR Gate & Leave APIs', x: 400, y: 120 },
      { id: 'pg', label: 'PostgreSQL', sublabel: 'Primary Store', x: 565, y: 70 },
      { id: 'redis', label: 'Redis', sublabel: 'Cache / State', x: 565, y: 175 },
    ],
    edges: [
      { from: 'web', to: 'edge', label: 'HTTPS' },
      { from: 'edge', to: 'api', label: 'Proxy' },
      { from: 'api', to: 'pg', label: 'SQL' },
      { from: 'api', to: 'redis', label: 'Session/Cache' },
    ],
  },
  'agentic-sherlock-ai': {
    title: 'Multi-Agent Forensic Reconstruction Flow',
    accentColor: '#FF7A66',
    nodes: [
      { id: 'ev', label: 'Evidence Intake', sublabel: 'Net / Mem / Logs', x: 75, y: 120 },
      { id: 'lg', label: 'LangGraph', sublabel: 'Agent Orchestrator', x: 255, y: 120 },
      { id: 'vdb', label: 'Vector DB + RAG', sublabel: 'Semantic Retrieval', x: 455, y: 65 },
      { id: 'kg', label: 'Knowledge Graph', sublabel: 'Entity Correlation', x: 455, y: 175 },
    ],
    edges: [
      { from: 'ev', to: 'lg', label: 'Normalized Artifacts' },
      { from: 'lg', to: 'vdb', label: 'RAG Query' },
      { from: 'lg', to: 'kg', label: 'Path Link' },
      { from: 'vdb', to: 'kg', label: 'Context' },
    ],
  },
  signalrelay: {
    title: 'SIGNALRELAY Planned Architecture Concept',
    accentColor: '#89BDA5',
    nodes: [
      { id: 'ing', label: 'Alert Ingestion', sublabel: 'Planned Go Service', x: 95, y: 120 },
      { id: 'bus', label: 'Relay Router', sublabel: 'Fault Rerouting', x: 300, y: 120 },
      { id: 'out', label: 'Dispatch Nodes', sublabel: 'Emergency Channels', x: 505, y: 120 },
    ],
    edges: [
      { from: 'ing', to: 'bus', label: 'Event' },
      { from: 'bus', to: 'out', label: 'Failover Route' },
    ],
  },
};

export function ProjectArchitectureDiagram({ slug }: { slug: string }) {
  const { prefersReducedMotion } = useExperience();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(prefersReducedMotion);

  const spec = ARCHITECTURE_SPECS[slug] ?? ARCHITECTURE_SPECS.phenopredict;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || prefersReducedMotion) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReducedMotion]);

  const nodeMap = new Map(spec.nodes.map((n) => [n.id, n]));

  return (
    <div ref={wrapRef} className={`arch-diagram-card ${visible ? 'is-animated' : ''}`}>
      <div className="arch-diagram-header">
        <span className="eyebrow-label">Architecture Diagram</span>
        <span className="arch-diagram-title">{spec.title}</span>
      </div>

      <div className="arch-svg-scroll">
        <svg
          className="arch-svg"
          viewBox="0 0 650 240"
          role="img"
          aria-label={spec.title}
        >
          <defs>
            <marker
              id={`arrow-${slug}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill={spec.accentColor} />
            </marker>
          </defs>

          {spec.edges.map((edge, idx) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;

            const midX = (from.x + to.x) * 0.5;
            const midY = (from.y + to.y) * 0.5 - 12;
            const d = `M ${from.x + 52} ${from.y} Q ${midX} ${midY} ${to.x - 58} ${to.y}`;
            return (
              <g key={`${edge.from}-${edge.to}-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={spec.accentColor}
                  strokeOpacity="0.65"
                  strokeWidth="1.8"
                  className="arch-edge-path"
                  markerEnd={`url(#arrow-${slug})`}
                />
                <text
                  x={midX}
                  y={midY - 4}
                  textAnchor="middle"
                  fill="#A1B4AA"
                  fontSize="10"
                  fontFamily="Manrope, sans-serif"
                >
                  {edge.label}
                </text>
              </g>
            );
          })}

          {spec.nodes.map((node) => (
            <g key={node.id} transform={`translate(${node.x - 62}, ${node.y - 30})`}>
              <rect
                width="124"
                height="60"
                rx="12"
                fill="#0E1F1B"
                stroke={spec.accentColor}
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <text
                x="62"
                y="25"
                textAnchor="middle"
                fill="#EEF5F0"
                fontSize="12"
                fontWeight="600"
                fontFamily="Manrope, sans-serif"
              >
                {node.label}
              </text>
              <text
                x="62"
                y="43"
                textAnchor="middle"
                fill="#89BDA5"
                fontSize="10"
                fontFamily="Manrope, sans-serif"
              >
                {node.sublabel}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
