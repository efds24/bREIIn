export interface Document {
  id: string;
  name: string;
  type: 'enlace' | 'archivo' | 'audio' | 'texto';
  topics: string[];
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
  { id: '1', name: 'Guía de React 2025', type: 'enlace', topics: ['1', '5'] },
  { id: '2', name: 'Estrategia de contenido Q1', type: 'archivo', topics: ['2'] },
  { id: '3', name: 'Reunión equipo 15-feb', type: 'audio', topics: ['6'] },
  { id: '4', name: 'Ideas para el nuevo producto', type: 'texto', topics: ['1', '2'] },
  { id: '5', name: 'Presupuesto 2026', type: 'archivo', topics: ['3'] },
  { id: '6', name: 'Tutorial de Figma', type: 'enlace', topics: ['5'] },
  { id: '7', name: 'Objetivos trimestrales', type: 'texto', topics: ['3', '6'] },
  { id: '8', name: 'Entrevista candidato senior', type: 'audio', topics: ['6'] },
  { id: '9', name: 'Análisis de competencia', type: 'archivo', topics: ['2'] },
  { id: '10', name: 'Notas del curso de liderazgo', type: 'texto', topics: ['4', '6'] },
  { id: '11', name: 'Artículo sobre IA generativa', type: 'enlace', topics: ['1'] },
  { id: '12', name: 'Wireframes app móvil', type: 'archivo', topics: ['5'] },
];

export const exampleQuestions = [
  '¿Qué documentos tengo sobre tecnología?',
  '¿Cuál es el presupuesto para este año?',
  'Resume las ideas del nuevo producto',
  '¿Qué temas he guardado sobre diseño?',
];
