import { useState, useEffect } from 'react';
import { Send, ChevronLeft, ChevronRight, FileText, Tag, X, Mic, StickyNote, Loader2 } from 'lucide-react';
import { fetchEntries, EntryResponse } from '../api/ingest';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface ChatDoc {
  id: string;
  name: string;
  type: 'enlace' | 'archivo' | 'audio' | 'texto';
  mainCategory: string;
  url?: string;
  content?: string;
  audioUrl?: string;
}

interface TopicItem {
  name: string;
  color: string;
  count: number;
}

const TOPIC_COLORS = [
  '#9b87f5', '#f472b6', '#fb923c', '#fbbf24',
  '#4ade80', '#38bdf8', '#a78bfa', '#f87171',
];

const EXAMPLE_QUESTIONS = [
  '¿Qué documentos tengo sobre tecnología?',
  '¿Cuál es el presupuesto para este año?',
  'Resume las ideas del nuevo producto',
  '¿Qué temas he guardado sobre diseño?',
];

function mapType(t: string): ChatDoc['type'] {
  switch (t) {
    case 'youtube': case 'web': return 'enlace';
    case 'audio': return 'audio';
    case 'document': return 'archivo';
    default: return 'texto';
  }
}

export function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [viewingDocument, setViewingDocument] = useState<ChatDoc | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const [allDocs, setAllDocs] = useState<ChatDoc[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchEntries()
      .then((entries) => {
        const docs: ChatDoc[] = entries.map((e) => {
          const ft = mapType(e.type);
          const resolvedUrl =
            ft === 'archivo' || ft === 'audio'
              ? e.file_url ?? undefined
              : e.source_url ?? undefined;
          return {
            id: e.id,
            name: (e.metadata?.title as string) ?? (e.metadata?.filename as string) ?? e.content?.slice(0, 50) ?? 'Sin título',
            type: ft,
            mainCategory: e.main_category ?? 'General',
            ...(ft === 'enlace' ? { url: resolvedUrl } : {}),
            ...(ft === 'archivo' ? { url: resolvedUrl } : {}),
            ...(ft === 'audio' ? { audioUrl: resolvedUrl } : {}),
            ...(ft === 'texto' ? { content: e.content } : {}),
          };
        });
        setAllDocs(docs);

        // Build topics from mainCategory
        const counts: Record<string, number> = {};
        for (const d of docs) (counts[d.mainCategory] ??= 0), counts[d.mainCategory]++;
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        setTopics(sorted.map(([name, count], i) => ({ name, color: TOPIC_COLORS[i % TOPIC_COLORS.length], count })));
      })
      .catch((err) => console.error('Error loading chatbot data:', err))
      .finally(() => setIsLoading(false));
  }, []);
  const handleSendMessage = () => {
    if (!inputValue.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
    };

    setMessages([...messages, newMessage]);
    setInputValue('');

    // Simular respuesta del asistente
    setTimeout(() => {
      const response: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Esta es una respuesta de ejemplo. En una implementación real, aquí se mostraría el resultado de procesar tu pregunta con los documentos almacenados.',
      };
      setMessages((prev) => [...prev, response]);
    }, 1000);
  };

  const handleExampleClick = (question: string) => {
    setInputValue(question);
  };

  // Filter documents by selected topic (mainCategory)
  const filteredDocuments = selectedTopic
    ? allDocs.filter((doc) => doc.mainCategory === selectedTopic)
    : allDocs;

  const handleTopicClick = (topicName: string) => {
    setSelectedTopic(selectedTopic === topicName ? null : topicName);
  };

  const getColorForType = (type: ChatDoc['type']) => {
    switch (type) {
      case 'enlace':
        return '#3b82f6'; // azul
      case 'archivo':
        return '#9b87f5'; // lila
      case 'audio':
        return '#f472b6'; // rosa
      case 'texto':
        return '#fbbf24'; // amarillo
      default:
        return '#9b87f5';
    }
  };

  const handleDocumentClick = (doc: ChatDoc) => {
    if (doc.type === 'enlace' && doc.url) {
      // Abrir enlace en nueva ventana
      window.open(doc.url, '_blank');
    } else if (doc.type === 'archivo' && doc.url) {
      // Abrir archivo en nueva ventana
      window.open(doc.url, '_blank');
    } else if (doc.type === 'audio' || doc.type === 'texto') {
      // Mostrar modal para audio o texto
      setViewingDocument(doc);
      setIsPlaying(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-100px)]">
      {/* Sidebar izquierdo - Documentos */}
      <div
        className={`bg-white border-r border-border transition-all duration-300 ${
          leftSidebarOpen ? 'w-52' : 'w-10'
        }`}
      >
        <div className="h-full flex flex-col">
          <div className="p-3 border-b border-border flex items-center justify-between">
            {leftSidebarOpen && (
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <h3 className="font-medium text-sm">Inbox</h3>
              </div>
            )}
            <button
              onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
              className="p-1 hover:bg-secondary rounded-lg transition-colors"
            >
              {leftSidebarOpen ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </div>

          {!leftSidebarOpen && (
            <div className="flex-1 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
          )}

          {leftSidebarOpen && (
            <div className="flex-1 overflow-y-auto p-3">
              {selectedTopic && (
                <div className="mb-3 pb-2 border-b border-border">
                  <button
                    onClick={() => setSelectedTopic(null)}
                    className="text-xs text-primary hover:underline"
                  >
                    ✕ Limpiar filtro
                  </button>
                </div>
              )}
              {isLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2 hover:bg-secondary rounded-lg cursor-pointer transition-colors text-xs"
                      onClick={() => handleDocumentClick(doc)}
                    >
                      {doc.name}
                    </div>
                  ))}
                </div>
              )}
              {filteredDocuments.length === 0 && (
                <p className="text-xs text-foreground/50 text-center mt-4">
                  No hay documentos
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Área de chat central */}
      <div className="flex-1 flex flex-col">
        <div className="flex-1 overflow-y-auto p-6">
          {messages.length === 0 ? (
            <div className="max-w-3xl mx-auto mt-16 text-center">
              <h2 className="text-3xl mb-4" style={{ color: '#9b87f5', fontWeight: 600 }}>
                ¡Hola! Bienvenido a bREIIn
              </h2>
              <p className="text-lg mb-8 text-foreground/70">
                Pregúntame lo que quieras sobre los archivos que has almacenado para más adelante.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-8">
                {EXAMPLE_QUESTIONS.map((question, index) => (
                  <button
                    key={index}
                    onClick={() => handleExampleClick(question)}
                    className="p-4 bg-white border-2 border-primary/20 rounded-xl hover:border-primary hover:shadow-md transition-all text-left"
                  >
                    <p className="text-sm text-foreground/80">{question}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-4 rounded-2xl ${
                      message.role === 'user'
                        ? 'bg-primary text-white'
                        : 'bg-white border border-border'
                    }`}
                  >
                    <p>{message.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Barra de entrada */}
        <div className="border-t border-border bg-white p-6">
          <div className="max-w-3xl mx-auto">
            <div className="flex gap-3 items-center bg-input-background rounded-2xl px-4 py-3 border border-border focus-within:border-primary transition-colors">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Escribe tu pregunta aquí..."
                className="flex-1 bg-transparent outline-none"
              />
              <button
                onClick={handleSendMessage}
                className="p-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar derecho - Temas */}
      <div
        className={`bg-white border-l border-border transition-all duration-300 ${
          rightSidebarOpen ? 'w-52' : 'w-10'
        }`}
      >
        <div className="h-full flex flex-col">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <button
              onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
              className="p-1 hover:bg-secondary rounded-lg transition-colors"
            >
              {rightSidebarOpen ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
            {rightSidebarOpen && (
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-primary" />
                <h3 className="font-medium text-sm">Temas</h3>
              </div>
            )}
          </div>

          {!rightSidebarOpen && (
            <div className="flex-1 flex items-center justify-center">
              <Tag className="w-5 h-5 text-primary" />
            </div>
          )}

          {rightSidebarOpen && (
            <div className="flex-1 overflow-y-auto p-3">
              {isLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : topics.length === 0 ? (
                <p className="text-xs text-foreground/50 text-center mt-4">No hay temas</p>
              ) : (
                <div className="space-y-1.5">
                  {topics.map((topic) => {
                    const isSelected = selectedTopic === topic.name;
                    return (
                      <div
                        key={topic.name}
                        className={`p-2 rounded-lg cursor-pointer transition-all text-xs flex items-center justify-between ${
                          isSelected ? 'ring-2 ring-offset-1 shadow-sm' : ''
                        }`}
                        style={{
                          backgroundColor: isSelected ? topic.color : `${topic.color}20`,
                          color: isSelected ? '#ffffff' : topic.color,
                        }}
                        onClick={() => handleTopicClick(topic.name)}
                      >
                        <span>{topic.name}</span>
                        <span className={`text-[10px] ${isSelected ? 'text-white/80' : 'opacity-60'}`}>
                          {topic.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal para ver documento (audio o texto) */}
      {viewingDocument && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header del modal */}
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div className="flex items-center gap-3">
                {viewingDocument.type === 'audio' ? (
                  <Mic className="w-6 h-6" style={{ color: getColorForType(viewingDocument.type) }} />
                ) : (
                  <StickyNote className="w-6 h-6" style={{ color: getColorForType(viewingDocument.type) }} />
                )}
                <h3 className="text-xl" style={{ color: '#9b87f5', fontWeight: 600 }}>
                  {viewingDocument.name}
                </h3>
              </div>
              <button
                onClick={() => {
                  setViewingDocument(null);
                  setIsPlaying(false);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido del modal */}
            <div className="p-6">
              {viewingDocument.type === 'audio' && viewingDocument.audioUrl && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-pink-50 to-purple-50 rounded-xl p-8">
                    <div className="flex items-center justify-center mb-6">
                      <div 
                        className="w-20 h-20 rounded-full flex items-center justify-center shadow-lg"
                        style={{ backgroundColor: getColorForType('audio') }}
                      >
                        <Mic className="w-10 h-10 text-white" />
                      </div>
                    </div>
                    <audio 
                      controls 
                      className="w-full"
                      src={viewingDocument.audioUrl}
                    >
                      Tu navegador no soporta el elemento de audio.
                    </audio>
                  </div>
                  <p className="text-sm text-foreground/60 text-center">
                    Reproduciendo audio guardado
                  </p>
                </div>
              )}

              {viewingDocument.type === 'texto' && viewingDocument.content && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl p-6">
                    <div className="prose max-w-none">
                      <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed">
                        {viewingDocument.content}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer con botón de cerrar */}
            <div className="flex justify-end gap-3 p-6 border-t border-border">
              <button
                onClick={() => {
                  setViewingDocument(null);
                  setIsPlaying(false);
                }}
                className="px-6 py-3 bg-primary text-white rounded-xl hover:shadow-lg transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}