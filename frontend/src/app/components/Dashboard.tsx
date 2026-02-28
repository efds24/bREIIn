import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchEntries, EntryResponse } from '../api/ingest';

// Color palette for topic cards
const TOPIC_COLORS = [
  '#9b87f5', // lila
  '#f472b6', // rosa
  '#fb923c', // naranja
  '#fbbf24', // amarillo
  '#4ade80', // verde
  '#38bdf8', // azul cielo
  '#a78bfa', // púrpura
  '#f87171', // rojo
];

interface TopicGroup {
  name: string;
  color: string;
  documents: { id: string; name: string }[];
}

export function Dashboard() {
  const [topics, setTopics] = useState<TopicGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchEntries()
      .then((entries) => {
        // Group entries by main_category
        const groups: Record<string, EntryResponse[]> = {};
        for (const e of entries) {
          const cat = e.main_category ?? 'General';
          (groups[cat] ??= []).push(e);
        }

        const sorted = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);
        setTopics(
          sorted.map(([name, docs], i) => ({
            name,
            color: TOPIC_COLORS[i % TOPIC_COLORS.length],
            documents: docs.map((d) => ({
              id: d.id,
              name:
                (d.metadata?.title as string) ??
                (d.metadata?.filename as string) ??
                d.content?.slice(0, 50) ??
                'Sin título',
            })),
          })),
        );
      })
      .catch((err) => console.error('Error loading dashboard:', err))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-140px)] flex items-center justify-center" style={{ backgroundColor: '#f5f3ff' }}>
        <div className="flex flex-col items-center gap-3 text-foreground/60">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p>Cargando temas…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-140px)] p-8" style={{ backgroundColor: '#f5f3ff' }}>
      <div className="max-w-screen-2xl mx-auto">
        <h2 className="text-2xl mb-8 text-center" style={{ color: '#9b87f5', fontWeight: 600 }}>
          Resumen de Temas
        </h2>

        {topics.length === 0 ? (
          <p className="text-center text-foreground/60">No hay documentos todavía. Añade información desde el Inbox.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {topics.map((topic) => (
              <div
                key={topic.name}
                className="p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:-rotate-1 cursor-pointer"
                style={{ backgroundColor: topic.color, minHeight: '200px' }}
              >
                <h3 className="text-xl mb-4 text-white pb-3 border-b border-white/30" style={{ fontWeight: 600 }}>
                  {topic.name}
                </h3>

                <div className="space-y-2">
                  {topic.documents.length > 0 ? (
                    topic.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="text-sm text-white/90 bg-white/20 px-3 py-2 rounded-lg backdrop-blur-sm truncate"
                      >
                        {doc.name}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-white/70 italic">No hay documentos</p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-white/30">
                  <p className="text-xs text-white/80">
                    {topic.documents.length} {topic.documents.length === 1 ? 'documento' : 'documentos'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
