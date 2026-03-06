import { useState, useEffect } from 'react';
import { Send, ChevronLeft, ChevronRight, FileText, Tag, X, Mic, StickyNote, Loader2, History, MessageSquare, Plus, Focus, XCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useRef } from "react";
import { fetchEntries } from '../api/ingest';
import {
  listSessions,
  createSession,
  getSession,
  addMessage as apiAddMessage,
  askQuestion,
  askQuestionAboutDocument,
  ChatSessionSummary,
  ChatMessage,
  getDailyDigest,
} from '../api/chat';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  docContext?: string; // nombre del documento enfocado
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
  'Resumen del día',
  '¿Cuál es el presupuesto para este año?',
  'Resume las ideas del nuevo producto',
  '¿Qué temas he guardado sobre diseño?',
];

function mapType(t: string): ChatDoc['type'] {
  const raw = t.replace(/^InputType\./i, '').toLowerCase();
  switch (raw) {
    case 'youtube': case 'web': return 'enlace';
    case 'audio': return 'audio';
    case 'document': return 'archivo';
    default: return 'texto';
  }
}

export function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  // Start sidebars collapsed on mobile (< md)
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [viewingDocument, setViewingDocument] = useState<ChatDoc | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const [allDocs, setAllDocs] = useState<ChatDoc[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ── Historial (persistido en MongoDB vía backend) ──────────────────────
  const [history, setHistory] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [viewingMessages, setViewingMessages] = useState<ChatMessage[] | null>(null);
  const [viewingSession, setViewingSession] = useState<ChatSessionSummary | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  // ── Documento enfocado (preguntas sobre un solo doc) ─────────────────
  const [focusedDoc, setFocusedDoc] = useState<ChatDoc | null>(null);



  // Cargar historial del backend al montar
  useEffect(() => {
    listSessions()
      .then(setHistory)
      .catch((err) => console.error('Error loading chat history:', err));
  }, []);

  // Refrescar la lista de sesiones
  const refreshHistory = async () => {
    try {
      const sessions = await listSessions();
      setHistory(sessions);
    } catch (err) {
      console.error('Error refreshing history:', err);
    }
  };

  // Nueva conversación
  const handleNewChat = () => {
    setMessages([]);
    setActiveSessionId(null);
    setViewingSession(null);
    setViewingMessages(null);
  };

  // Ver una sesión pasada (solo lectura)
  const handleViewSession = async (session: ChatSessionSummary) => {
    try {
      const full = await getSession(session.id);
      setViewingSession(session);
      setViewingMessages(full.messages);
    } catch (err) {
      console.error('Error loading session:', err);
    }
  };

  // Volver a la conversación activa
  const handleBackToActive = () => {
    setViewingSession(null);
    setViewingMessages(null);
  };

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

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userText = inputValue;
    setInputValue('');

    // Optimistic UI: show the user message immediately
    const tempUserMsg: Message = {
      id: `tmp-${Date.now()}`,
      role: 'user',
      content: userText,
      ...(focusedDoc ? { docContext: focusedDoc.name } : {}),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      // Create session on first message
      let sessionId = activeSessionId;
      if (!sessionId) {
        const created = await createSession(userText.slice(0, 50));
        sessionId = created.id;
        setActiveSessionId(sessionId);
      }

      // Show typing indicator
      const typingMsg: Message = { id: `typing-${Date.now()}`, role: 'assistant', content: '...' };
      setMessages((prev) => [...prev, typingMsg]);

      // Call RAG-powered ask endpoint (scoped to doc if focused)
      let user_message: { id: string; content: string };
      let assistant_message: { id: string; content: string };

      if (focusedDoc) {
        const data = await askQuestionAboutDocument(sessionId, focusedDoc.id, userText);
        let answer = typeof data.related === 'string' ? data.related : JSON.stringify(data.related, null, 2);
        // Clean up escaped newlines and ensure proper markdown formatting
        answer = answer.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        user_message = { id: `usr-${Date.now()}`, content: userText };
        assistant_message = { id: `ast-${Date.now()}`, content: answer };
      } else {
        const data = await askQuestion(sessionId, userText);
        user_message = data.user_message;
        assistant_message = data.assistant_message;
      }

      // Replace temp user msg with persisted one, remove typing, add real answer
      setMessages((prev) =>
        prev
          .filter((m) => m.id !== typingMsg.id)
          .map((m) => (m.id === tempUserMsg.id ? { ...m, id: user_message.id } : m))
          .concat({
            id: assistant_message.id,
            role: 'assistant',
            content: assistant_message.content,
            ...(focusedDoc ? { docContext: focusedDoc.name } : {}),
          })
      );

      // Refresh sidebar history
      await refreshHistory();
    } catch (err) {
      console.error('Error sending message:', err);
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', content: 'Error al enviar el mensaje. Inténtalo de nuevo.' },
      ]);
    }
  };

  const handleDailyDigest = async (question: string) => {
    if (!inputValue.trim()) return;
    const userText = question;
    setInputValue('');

    // Optimistic UI: show the user message immediately
    const tempUserMsg: Message = {
      id: `tmp-${Date.now()}`,
      role: 'user',
      content: userText
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      // Create session on first message
      let sessionId = activeSessionId;
      if (!sessionId) {
        const created = await createSession(userText.slice(0, 50));
        sessionId = created.id;
        setActiveSessionId(sessionId);
      }

      // Show typing indicator
      const typingMsg: Message = { id: `typing-${Date.now()}`, role: 'assistant', content: '...' };
      setMessages((prev) => [...prev, typingMsg]);

      // Call RAG-powered ask endpoint (scoped to doc if focused)
      let user_message: { id: string; content: string };
      let assistant_message: { id: string; content: string };

    
      const data = await getDailyDigest(sessionId);
      user_message = data.user_message;
      assistant_message = data.assistant_message;

      // Replace temp user msg with persisted one, remove typing, add real answer
      setMessages((prev) =>
        prev
          .filter((m) => m.id !== typingMsg.id)
          .map((m) => (m.id === tempUserMsg.id ? { ...m, id: user_message.id } : m))
          .concat({
            id: assistant_message.id,
            role: 'assistant',
            content: assistant_message.content
          })
      );

      // Refresh sidebar history
      await refreshHistory();
    } catch (err) {
      console.error('Error sending message:', err);
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', content: 'Error al enviar el mensaje. Inténtalo de nuevo.' },
      ]);
    }
  };

  const handleExampleClick = (question: string) => {
    setInputValue(question);
  };

  const handleDailyDigestBtn = (question: string) =>{
    setInputValue(question);
    handleDailyDigest(question);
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
    <div className="flex h-[calc(100vh-80px)] sm:h-[calc(100vh-100px)] relative">
      {/* Overlay backdrop for mobile sidebars */}
      {(leftSidebarOpen || rightSidebarOpen) && (
        <div
          className="fixed inset-0 bg-black/30 z-30 md:hidden"
          onClick={() => { setLeftSidebarOpen(false); setRightSidebarOpen(false); }}
        />
      )}

      {/* Sidebar izquierdo - Documentos */}
      <div
        className={`bg-white border-r border-border transition-all duration-300
          fixed md:relative inset-y-0 left-0 z-40 md:z-auto
          ${leftSidebarOpen ? 'w-64 sm:w-52 translate-x-0' : 'w-10 -translate-x-full md:translate-x-0'}
          md:translate-x-0
        `}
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
                      className={`group p-2 rounded-lg cursor-pointer transition-colors text-xs flex items-center gap-2 ${
                        focusedDoc?.id === doc.id
                          ? 'bg-primary/15 ring-1 ring-primary/40'
                          : 'hover:bg-secondary'
                      }`}
                      onClick={() => handleDocumentClick(doc)}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getColorForType(doc.type) }}
                      />
                      <span className="truncate flex-1">{doc.name}</span>
                      <button
                        title="Preguntar sobre este documento"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedDoc(focusedDoc?.id === doc.id ? null : doc);
                        }}
                        className={`shrink-0 p-0.5 rounded transition-colors ${
                          focusedDoc?.id === doc.id
                            ? 'text-primary'
                            : 'opacity-0 group-hover:opacity-100 text-foreground/40 hover:text-primary'
                        }`}
                      >
                        <Focus className="w-3.5 h-3.5" />
                      </button>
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
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile sidebar toggles */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-white md:hidden">
          <button
            onClick={() => { setLeftSidebarOpen(!leftSidebarOpen); setRightSidebarOpen(false); }}
            className="p-2 rounded-lg hover:bg-secondary transition-colors"
          >
            <FileText className="w-4 h-4 text-primary" />
          </button>
          <span className="text-xs text-foreground/50">bREIIn Chat</span>
          <button
            onClick={() => { setRightSidebarOpen(!rightSidebarOpen); setLeftSidebarOpen(false); }}
            className="p-2 rounded-lg hover:bg-secondary transition-colors"
          >
            <Tag className="w-4 h-4 text-primary" />
          </button>
        </div>

        {/* Banner de solo lectura cuando se ve el historial */}
        {viewingSession && (
          <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-4 py-2 flex items-center justify-between">
            <span className="text-xs text-amber-700 flex items-center gap-2">
              <History className="w-3.5 h-3.5" />
              Viendo conversación del{' '}
              {new Date(viewingSession.created_at).toLocaleDateString('es-ES', {
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <button
              onClick={handleBackToActive}
              className="text-xs text-primary font-medium hover:underline"
            >
              Volver a la conversación actual
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {/* Mensajes a mostrar: historial o activos */}
          {(() => {
            const displayMessages = viewingMessages ?? messages;
            return displayMessages.length === 0 ? (
            <div className="max-w-3xl mx-auto mt-8 sm:mt-16 text-center px-2">
              <h2 className="text-xl sm:text-3xl mb-3 sm:mb-4" style={{ color: '#9b87f5', fontWeight: 600 }}>
                ¡Hola! Bienvenido a bREIIn
              </h2>
              <p className="text-sm sm:text-lg mb-6 sm:mb-8 text-foreground/70">
                Pregúntame lo que quieras sobre los archivos que has almacenado para más adelante.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 sm:mt-8">
                {EXAMPLE_QUESTIONS.map((question, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      if (index === 0) {
                        handleDailyDigestBtn(question);
                      } else {
                        handleExampleClick(question);
                      }
                    }}
                    className="p-4 bg-white border-2 border-primary/20 rounded-xl hover:border-primary hover:shadow-md transition-all text-left"
                  >
                    <p className="text-sm text-foreground/80">{question}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4">
              {displayMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl ${
                      message.role === 'user'
                        ? 'bg-primary text-white'
                        : 'bg-white border border-border'
                    }`}
                  >
                    {/* Badge de documento enfocado */}
                    {message.docContext && (
                      <div className={`flex items-center gap-1.5 px-4 pt-3 pb-0 text-xs ${
                        message.role === 'user' ? 'text-white/70' : 'text-primary'
                      }`}>
                        <FileText className="w-3 h-3" />
                        <span className="font-medium truncate">{message.docContext}</span>
                      </div>
                    )}
                    <div className="p-4">
                    {message.role === 'assistant' ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-li:text-foreground prose-code:bg-gray-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-pre:rounded-xl prose-a:text-primary prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p>{message.content}</p>
                    )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
          })()}
        </div>

        {/* Barra de entrada — solo visible en conversación activa */}
        {!viewingSession && (
        <div className="border-t border-border bg-white p-3 sm:p-6">
          <div className="max-w-3xl mx-auto relative">
            <div className="flex gap-2 sm:gap-3 items-center bg-input-background rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 border border-border focus-within:border-primary transition-colors">
              {/* Botón circular de historial */}
              <button
                onClick={() => setHistoryOpen(!historyOpen)}
                className={`p-2 rounded-full transition-colors shrink-0 ${
                  historyOpen
                    ? 'bg-primary text-white'
                    : 'hover:bg-secondary text-foreground/50 hover:text-primary'
                }`}
                title="Historial de conversaciones"
              >
                <History className="w-5 h-5" />
              </button>

              {/* Pill de documento enfocado */}
              {focusedDoc && (
                <div className="flex items-center gap-1.5 bg-primary/10 text-primary text-xs font-medium pl-2.5 pr-1.5 py-1 rounded-full shrink-0 max-w-[180px]">
                  <FileText className="w-3 h-3 shrink-0" />
                  <span className="truncate">{focusedDoc.name}</span>
                  <button
                    onClick={() => setFocusedDoc(null)}
                    className="p-0.5 rounded-full hover:bg-primary/20 transition-colors"
                    title="Dejar de preguntar sobre este documento"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder={focusedDoc ? `Pregunta sobre ${focusedDoc.name}...` : 'Escribe tu pregunta aquí...'}
                className="flex-1 bg-transparent outline-none"
              />
              <button
                onClick={handleSendMessage}
                className="p-2 bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>

            {/* Popover de historial */}
            {historyOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-[calc(100vw-2rem)] sm:w-72 bg-white rounded-xl border border-border shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                {/* Cabecera */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" />
                    <h3 className="font-medium text-sm">Historial</h3>
                  </div>
                  <button
                    onClick={() => { handleNewChat(); setHistoryOpen(false); }}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-primary/10 text-primary rounded-md hover:bg-primary/20 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Nueva
                  </button>
                </div>

                {/* Lista de sesiones */}
                <div className="max-h-64 overflow-y-auto p-2 space-y-1">
                  {history.length === 0 ? (
                    <p className="text-xs text-foreground/50 text-center py-6">
                      Sin conversaciones anteriores
                    </p>
                  ) : (
                    history.map((session) => {
                      const isActive = session.id === activeSessionId && !viewingSession;
                      return (
                        <div
                          key={session.id}
                          onClick={() => { handleViewSession(session); setHistoryOpen(false); }}
                          className={`p-2.5 rounded-lg cursor-pointer transition-all text-xs ${
                            isActive
                              ? 'bg-primary/15 text-primary font-medium'
                              : 'hover:bg-secondary'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <MessageSquare className="w-3 h-3 mt-0.5 shrink-0 opacity-60" />
                            <div className="min-w-0">
                              <p className="truncate">{session.title}</p>
                              <p className="text-[10px] opacity-50 mt-0.5">
                                {new Date(session.created_at).toLocaleDateString('es-ES', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Sidebar derecho - Temas */}
      <div
        className={`bg-white border-l border-border transition-all duration-300
          fixed md:relative inset-y-0 right-0 z-40 md:z-auto
          ${rightSidebarOpen ? 'w-64 sm:w-52 translate-x-0' : 'w-10 translate-x-full md:translate-x-0'}
          md:translate-x-0
        `}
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