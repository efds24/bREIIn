import { topics, documents } from '../data/mockData';

export function Dashboard() {
  // Agrupar documentos por tema
  const getDocumentsByTopic = (topicId: string) => {
    return documents.filter((doc) => doc.topics.includes(topicId));
  };

  return (
    <div className="min-h-[calc(100vh-140px)] p-8" style={{ backgroundColor: '#f5f3ff' }}>
      <div className="max-w-screen-2xl mx-auto">
        <h2 className="text-2xl mb-8 text-center" style={{ color: '#9b87f5', fontWeight: 600 }}>
          Resumen de Temas
        </h2>

        {/* Grid de post-its */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {topics.map((topic) => {
            const topicDocs = getDocumentsByTopic(topic.id);
            
            return (
              <div
                key={topic.id}
                className="p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:-rotate-1 cursor-pointer"
                style={{
                  backgroundColor: topic.color,
                  minHeight: '200px',
                }}
              >
                {/* Título del tema */}
                <h3 className="text-xl mb-4 text-white pb-3 border-b border-white/30" style={{ fontWeight: 600 }}>
                  {topic.name}
                </h3>

                {/* Lista de documentos */}
                <div className="space-y-2">
                  {topicDocs.length > 0 ? (
                    topicDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="text-sm text-white/90 bg-white/20 px-3 py-2 rounded-lg backdrop-blur-sm"
                      >
                        {doc.name}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-white/70 italic">No hay documentos</p>
                  )}
                </div>

                {/* Contador */}
                <div className="mt-4 pt-3 border-t border-white/30">
                  <p className="text-xs text-white/80">
                    {topicDocs.length} {topicDocs.length === 1 ? 'documento' : 'documentos'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
