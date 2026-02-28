export interface Document {
  id: string;
  name: string;
  type: 'enlace' | 'archivo' | 'audio' | 'texto';
  topics: string[];
  url?: string; // Para enlaces y archivos
  content?: string; // Para textos
  audioUrl?: string; // Para audios
}

export interface Topic {
  id: string;
  name: string;
  color: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

// Colores para los temas
export const topicColors = [
  '#9b87f5', // lila
  '#f472b6', // rosa
  '#fb923c', // naranja
  '#fbbf24', // amarillo
  '#4ade80', // verde
  '#38bdf8', // azul cielo
  '#a78bfa', // púrpura
  '#f87171', // rojo
];

export const topics: Topic[] = [
  { id: '1', name: 'Tecnología', color: topicColors[0] },
  { id: '2', name: 'Marketing', color: topicColors[1] },
  { id: '3', name: 'Finanzas', color: topicColors[2] },
  { id: '4', name: 'Desarrollo Personal', color: topicColors[3] },
  { id: '5', name: 'Diseño', color: topicColors[4] },
  { id: '6', name: 'Recursos Humanos', color: topicColors[5] },
];

export const documents: Document[] = [
  { id: '1', name: 'Guía de React 2025', type: 'enlace', topics: ['1', '5'], url: 'https://react.dev/learn' },
  { id: '2', name: 'Estrategia de contenido Q1', type: 'archivo', topics: ['2'], url: 'https://www.example.com/files/content-strategy.pdf' },
  { id: '3', name: 'Reunión equipo 15-feb', type: 'audio', topics: ['6'], audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: '4', name: 'Ideas para el nuevo producto', type: 'texto', topics: ['1', '2'], content: 'Ideas principales para el nuevo producto:\n\n1. Integración con IA para sugerencias automáticas\n2. Interfaz minimalista y fácil de usar\n3. Enfoque en la experiencia móvil\n4. Sistema de etiquetado inteligente\n5. Búsqueda semántica avanzada\n\nObjetivos:\n- Lanzamiento en Q2 2026\n- Target: profesionales del conocimiento\n- Freemium con planes premium\n\nCompetidores a analizar:\n- Notion\n- Obsidian\n- Roam Research' },
  { id: '5', name: 'Presupuesto 2026', type: 'archivo', topics: ['3'], url: 'https://www.example.com/files/budget-2026.xlsx' },
  { id: '6', name: 'Tutorial de Figma', type: 'enlace', topics: ['5'], url: 'https://www.figma.com/resources/learn-design/' },
  { id: '7', name: 'Objetivos trimestrales', type: 'texto', topics: ['3', '6'], content: 'Objetivos Q1 2026:\n\nEquipo de Desarrollo:\n- Completar migración a nueva arquitectura\n- Reducir deuda técnica en un 30%\n- Implementar testing automatizado\n\nEquipo de Marketing:\n- Aumentar tráfico web en 50%\n- Lanzar campaña de contenidos\n- Mejorar conversión del funnel\n\nEquipo de Ventas:\n- Cerrar 10 nuevos clientes enterprise\n- Aumentar ARR en 40%\n- Optimizar proceso de onboarding\n\nRRHH:\n- Contratar 5 nuevos talentos\n- Implementar programa de desarrollo profesional\n- Mejorar índice de satisfacción del equipo' },
  { id: '8', name: 'Entrevista candidato senior', type: 'audio', topics: ['6'], audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { id: '9', name: 'Análisis de competencia', type: 'archivo', topics: ['2'], url: 'https://www.example.com/files/competitor-analysis.pdf' },
  { id: '10', name: 'Notas del curso de liderazgo', type: 'texto', topics: ['4', '6'], content: 'Apuntes del curso de liderazgo transformacional:\n\nPrincipios clave:\n1. Liderazgo es influencia, no autoridad\n2. Escucha activa antes de actuar\n3. Empodera a tu equipo\n4. Sé el ejemplo del cambio que quieres ver\n\nHerramientas prácticas:\n- Framework de feedback constructivo\n- Técnicas de coaching 1:1\n- Cómo facilitar reuniones efectivas\n- Manejo de conflictos con empatía\n\nAcciones a implementar:\n- Sesiones semanales 1:1 con el equipo\n- Crear espacio para feedback bidireccional\n- Celebrar los pequeños logros\n- Fomentar la experimentación y el aprendizaje' },
  { id: '11', name: 'Artículo sobre IA generativa', type: 'enlace', topics: ['1'], url: 'https://openai.com/blog' },
  { id: '12', name: 'Wireframes app móvil', type: 'archivo', topics: ['5'], url: 'https://www.example.com/files/wireframes.fig' },
];

export const exampleQuestions = [
  '¿Qué documentos tengo sobre tecnología?',
  '¿Cuál es el presupuesto para este año?',
  'Resume las ideas del nuevo producto',
  '¿Qué temas he guardado sobre diseño?',
];