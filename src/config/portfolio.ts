export type ChapterId =
  | 'seed'
  | 'cell'
  | 'root'
  | 'fruits'
  | 'atoms'
  | 'rebirth';

export type ProjectAccent = 'emerald' | 'gold' | 'coral' | 'sage';

export type ProjectStatus = 'ACTIVE' | 'PLANNED' | 'IN PROGRESS';

export interface ProjectLinks {
  github?: string;
  live?: string;
  docs?: string;
}

export interface ProjectPart {
  id: string;
  title: string;
  summary: string;
  verifiedHighlights: readonly string[];
}

export interface PortfolioProject {
  id: string;
  slug: string;
  code: string;
  title: string;
  fullTitle?: string;
  environmentName: string;
  shortDescription: string;
  technologies: readonly string[];
  accent: ProjectAccent;
  enabled: boolean;
  status: ProjectStatus;
  overview: string;
  problem: string | null;
  approach: string | null;
  myContribution: string | null;
  verifiedResults: readonly string[];
  challengesAndLessons: string | null;
  parts?: readonly ProjectPart[];
  illustrativeDisclaimer?: string;
  links: ProjectLinks;
}

export interface EducationEntry {
  duration: string;
  degree: string;
  institution: string;
  scoreLabel: string;
}

export interface SkillCategory {
  id: string;
  name: string;
  items: readonly string[];
}

export interface ChapterDefinition {
  id: ChapterId;
  index: string;
  label: string;
  navAnchor?: string;
}

export interface PortfolioConfig {
  site: {
    brandTitle: string;
    subtitle: string;
    footerCredit: string;
  };
  identity: {
    fullName: string;
    heroDisplayName: string;
    tagline: string;
    roleLine: string;
    email: string;
    github: string;
    linkedin: string;
    photoUrl: string | null;
    about: string;
  };
  education: readonly EducationEntry[];
  chapters: readonly ChapterDefinition[];
  projects: readonly PortfolioProject[];
  skills: readonly SkillCategory[];
  features: {
    audioEnabledByDefault: boolean;
    enableCustomCursor: boolean;
    signalRelayEnabled: boolean;
    /**
     * Phase 1 gate: seed geometry & materials remain in static still mode until
     * the user approves the still render before animation is enabled.
     */
    enableSeedAnimation: boolean;
  };
}

const SIGNAL_RELAY_ENABLED = false;

export const PORTFOLIO_CONFIG: PortfolioConfig = {
  site: {
    brandTitle: 'LIVING GENOME',
    subtitle: 'The Architecture of Growth',
    footerCredit: 'Designed and built by Sanhith.',
  },
  identity: {
    fullName: 'Madugula Sanhith Reddy',
    heroDisplayName: 'SANHITH',
    tagline: 'I build systems that grow.',
    roleLine: 'Computer Science Student | Backend | Cloud | AI',
    email: 'sanhith.m007@gmail.com',
    github: 'https://github.com/sanhith2117',
    linkedin: 'https://www.linkedin.com/in/sanhith-reddy-4139a4344/',
    photoUrl: null,
    about:
      "I'm Sanhith, a Computer Science student who likes building backend systems that people actually use. I work across APIs, cloud and AI.",
  },
  education: [
    {
      duration: '2024–2028',
      degree: 'B.Tech Computer Science and Engineering',
      institution: 'Keshav Memorial Institute of Technology',
      scoreLabel: 'CGPA: 8.31/10',
    },
  ],
  chapters: [
    { id: 'seed', index: '01', label: 'HOME', navAnchor: '#seed' },
    { id: 'cell', index: '02', label: 'ABOUT', navAnchor: '#about' },
    { id: 'root', index: '03', label: 'WORLDS', navAnchor: '#roots' },
    { id: 'fruits', index: '04', label: 'PROJECTS', navAnchor: '#projects' },
    { id: 'atoms', index: '05', label: 'SKILLS', navAnchor: '#skills' },
    { id: 'rebirth', index: '06', label: 'CONTACT', navAnchor: '#contact' },
  ],
  projects: [
    {
      id: 'phenopredict',
      slug: 'phenopredict',
      code: 'WORLD 01',
      title: 'PHENOPREDICT',
      environmentName: 'PEACEFUL LIVING FOREST',
      shortDescription:
        'An AI-powered plant phenotype prediction platform using machine learning and image-based disease analysis.',
      technologies: ['Python', 'XGBoost', 'Scikit-learn', 'FastAPI', 'React'],
      accent: 'emerald',
      enabled: true,
      status: 'ACTIVE',
      overview:
        'An AI-powered plant phenotype prediction platform using machine learning and image-based disease analysis.',
      problem:
        'Agronomic trait estimation and early foliar disease triage benefit from unified ML inference exposed cleanly to interactive visualizations.',
      approach:
        'A machine learning workflow built with Python, XGBoost, and Scikit-learn paired with image-based disease analysis, exposed via FastAPI endpoints and a React visualization layer.',
      myContribution: null,
      verifiedResults: [],
      challengesAndLessons: null,
      illustrativeDisclaimer:
        'ILLUSTRATIVE VISUALIZATION — The floral seed chart shown in 3D is conceptual artistry, not raw model telemetry.',
      links: {
        github: '',
        live: '',
        docs: '',
      },
    },
    {
      id: 'garuda',
      slug: 'garuda',
      code: 'WORLD 02',
      title: 'GARUDA',
      environmentName: 'MECHANICAL EAGLE KINGDOM',
      shortDescription:
        'Institutional QR gate security operated across 4 institutions alongside an independently verified student leave management workflow.',
      technologies: [
        'React',
        'TypeScript',
        'FastAPI',
        'PostgreSQL',
        'Redis',
        'Docker',
        'Nginx',
        'AWS',
      ],
      accent: 'gold',
      enabled: true,
      status: 'ACTIVE',
      overview:
        'Two independent institutional systems presented separately without merging their operational metrics or scope.',
      problem: null,
      approach: null,
      myContribution: null,
      verifiedResults: [],
      challengesAndLessons: null,
      parts: [
        {
          id: 'garuda-gate-security',
          title: 'INSTITUTIONAL GATE SECURITY SYSTEM',
          summary: 'Adapted, deployed, and operated across 4 institutions with QR-based verification.',
          verifiedHighlights: [
            'QR-based entry verification workflow',
            'Operated across 4 institutions',
          ],
        },
        {
          id: 'garuda-leave-management',
          title: 'STUDENT LEAVE MANAGEMENT SYSTEM',
          summary:
            'Role-based workflow backend tested under automated suites and concurrent request load.',
          verifiedHighlights: [
            'Role-based workflows',
            '30/30 automated tests passing',
            'Tested with 50 concurrent users with 0% request failures',
          ],
        },
      ],
      links: {
        github: '',
        live: '',
        docs: '',
      },
    },
    {
      id: 'agentic-sherlock-ai',
      slug: 'agentic-sherlock-ai',
      code: 'WORLD 03',
      title: 'AGENTIC SHERLOCK AI',
      fullTitle:
        'A Hierarchical Cognitive Multi-Agent Framework for Cyber Attack Reconstruction and Digital Forensics',
      environmentName: 'DIGITAL FORENSICS WORLD',
      shortDescription:
        'Multi-agent reconstruction of cyber attacks from network, memory and log evidence.',
      technologies: ['Python', 'LangGraph', 'RAG', 'Knowledge Graphs', 'Vector Databases'],
      accent: 'coral',
      enabled: true,
      status: 'ACTIVE',
      overview:
        'A Hierarchical Cognitive Multi-Agent Framework for Cyber Attack Reconstruction and Digital Forensics across network, memory, and log artifacts.',
      problem: null,
      approach:
        'Hierarchical multi-agent orchestration in Python and LangGraph combining Retrieval-Augmented Generation (RAG), Vector Databases, and Knowledge Graphs for forensic evidence correlation and attack-path reconstruction.',
      myContribution: null,
      verifiedResults: [],
      challengesAndLessons: null,
      illustrativeDisclaimer:
        'ILLUSTRATIVE RECONSTRUCTION — Attack paths and timelines inside the 3D chamber are conceptual visualizations.',
      links: {
        github: '',
        live: '',
        docs: '',
      },
    },
    {
      id: 'signalrelay',
      slug: 'signalrelay',
      code: 'WORLD 04',
      title: 'SIGNALRELAY',
      environmentName: 'FUTURISTIC CONNECTED CITY',
      shortDescription: 'Planned Go-based microservices for emergency alerts.',
      technologies: ['Go', 'Microservices'],
      accent: 'sage',
      enabled: SIGNAL_RELAY_ENABLED,
      status: SIGNAL_RELAY_ENABLED ? 'IN PROGRESS' : 'PLANNED',
      overview: 'Planned Go-based microservices architecture for resilient emergency alerts.',
      problem: null,
      approach: null,
      myContribution: null,
      verifiedResults: [],
      challengesAndLessons: null,
      illustrativeDisclaimer:
        'PLANNED CONCEPT — Architectural visualization of planned microservices, not proof of an implemented deployment.',
      links: {
        github: '',
        live: '',
        docs: '',
      },
    },
  ],
  skills: [
    {
      id: 'programming',
      name: 'Programming',
      items: ['Java', 'Python', 'C', 'JavaScript', 'TypeScript', 'SQL'],
    },
    {
      id: 'computer-science',
      name: 'Computer Science',
      items: ['DSA', 'OOP', 'OS', 'DBMS', 'Networks'],
    },
    {
      id: 'backend',
      name: 'Backend',
      items: ['FastAPI', 'Node.js', 'REST', 'Microservices', 'WebSockets', 'JWT', 'Load Testing'],
    },
    {
      id: 'cloud-devops',
      name: 'Cloud and DevOps',
      items: ['AWS', 'Docker', 'Nginx', 'CI/CD', 'GitHub Actions', 'Linux'],
    },
    {
      id: 'databases',
      name: 'Databases',
      items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis'],
    },
    {
      id: 'ai-ml',
      name: 'AI and Machine Learning',
      items: [
        'LLMs',
        'Agentic AI',
        'RAG',
        'LangChain',
        'LangGraph',
        'Scikit-learn',
        'XGBoost',
        'Pandas',
        'NumPy',
      ],
    },
    {
      id: 'tools',
      name: 'Tools',
      items: ['Git', 'PyTest', 'Postman'],
    },
  ],
  features: {
    audioEnabledByDefault: false,
    enableCustomCursor: true,
    signalRelayEnabled: SIGNAL_RELAY_ENABLED,
    enableSeedAnimation: true,
  },
};

export function hasVisibleLinks(links: ProjectLinks): boolean {
  return Boolean(links.github || links.live || links.docs);
}
