import { useState, useEffect, useRef, useCallback } from 'react';
import { Loader2, X, FileText, Link2, Mic, StickyNote, ExternalLink, Play, LayoutGrid, Share2, Search, Sparkles } from 'lucide-react';
import { fetchEntries, searchEntries, EntryResponse } from '../api/ingest';
import { GraphView } from './GraphView';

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

type DocType = 'enlace' | 'archivo' | 'audio' | 'texto';

const DOC_TYPE_LABELS: Record<DocType, string> = {
  enlace: 'Enlace',
  archivo: 'Documento',
  audio: 'Audio',
  texto: 'Texto',
};

interface DashDoc {
  id: string;
  name: string;
  type: DocType;
  mainCategory: string;
  subcategories: string[];
  url?: string;
  content?: string;
  audioUrl?: string;
}

interface TopicGroup {
  name: string;
  color: string;
  documents: DashDoc[];
}

function mapType(t: string): DocType {
  const raw = t.replace(/^InputType\./i, '').toLowerCase();
  switch (raw) {
    case 'youtube': case 'web': return 'enlace';
    case 'audio': return 'audio';
    case 'document': return 'archivo';
    default: return 'texto';
  }
}

function entryToDoc(e: EntryResponse): DashDoc {
  const ft = mapType(e.type);
  const resolvedUrl =
    ft === 'archivo' || ft === 'audio'
      ? e.file_url ?? undefined
      : e.source_url ?? undefined;
  return {
    id: e.id,
    name:
      (e.metadata?.title as string) ??
      (e.metadata?.filename as string) ??
      e.content?.slice(0, 60) ??
      'Sin título',
    type: ft,
    mainCategory: e.main_category ?? 'General',
    subcategories: e.subcategories ?? [],
    ...(ft === 'enlace' ? { url: resolvedUrl } : {}),
    ...(ft === 'archivo' ? { url: resolvedUrl } : {}),
    ...(ft === 'audio' ? { audioUrl: resolvedUrl } : {}),
    ...(ft === 'texto' ? { content: e.content } : {}),
  };
}

function getIconForType(type: DocType) {
  switch (type) {
    case 'enlace': return Link2;
    case 'archivo': return FileText;
    case 'audio': return Mic;
    case 'texto': return StickyNote;
    default: return FileText;
  }
}

function getColorForType(type: DocType) {
  switch (type) {
    case 'enlace': return '#3b82f6';
    case 'archivo': return '#9b87f5';
    case 'audio': return '#f472b6';
    case 'texto': return '#fbbf24';
    default: return '#9b87f5';
  }
}

type ViewMode = 'cards' | 'graph';

export function Dashboard() {
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [topics, setTopics] = useState<TopicGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<TopicGroup | null>(null);
  const [viewingDocument, setViewingDocument] = useState<DashDoc | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchedIds, setMatchedIds] = useState<Set<string> | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetchEntries()
      .then((entries) => {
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
            documents: docs.map(entryToDoc),
          })),
        );
      })
      .catch((err) => console.error('Error loading dashboard:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const handleDocClick = (doc: DashDoc) => {
    if (doc.type === 'enlace' && doc.url) {
      window.open(doc.url, '_blank', 'noopener,noreferrer');
    } else if (doc.type === 'archivo' && doc.url) {
      window.open(doc.url, '_blank', 'noopener,noreferrer');
    } else if (doc.type === 'audio' || doc.type === 'texto') {
      setViewingDocument(doc);
      setIsPlaying(false);
    }
  };

  // Debounced semantic search
  const runSemanticSearch = useCallback((query: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setMatchedIds(null);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const hits = await searchEntries(query.trim());
        setMatchedIds(new Set(hits.map((h) => h.entry_id)));
      } catch {
        // Fallback: don't filter
        setMatchedIds(null);
      } finally {
        setIsSearching(false);
      }
    }, 400);
  }, []);

  useEffect(() => {
    runSemanticSearch(searchQuery);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery, runSemanticSearch]);

  // Filter topics by semantic search results
  const filteredTopics = matchedIds
    ? topics
        .map((topic) => ({
          ...topic,
          documents: topic.documents.filter((doc) => matchedIds.has(doc.id)),
        }))
        .filter((topic) => topic.documents.length > 0)
    : topics;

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
    <div className="min-h-[calc(100vh-140px)] flex flex-col" style={{ backgroundColor: '#f5f3ff' }}>
      {/* ── Header with toggle ─────────────────────────────────────── */}
      <div className="px-4 sm:px-8 pt-4 sm:pt-8 pb-4">
        <div className="max-w-screen-2xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h2 className="text-lg sm:text-2xl truncate" style={{ color: '#9b87f5', fontWeight: 600 }}>
            {viewMode === 'cards' ? 'Resumen de Temas' : 'Grafo de Conocimiento'}
          </h2>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Search box — only in cards mode */}
            {viewMode === 'cards' && (
              <div className="relative flex-1 sm:flex-initial sm:w-72">
                {isSearching ? (
                  <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9b87f5] animate-spin pointer-events-none" />
                ) : (
                  <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9b87f5]/60 pointer-events-none" />
                )}
                <input
                  type="text"
                  placeholder="Búsqueda semántica…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-sm rounded-xl border border-border bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-[#9b87f5]/40 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center bg-white rounded-xl shadow-sm p-1 gap-0.5 shrink-0">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                viewMode === 'cards'
                  ? 'bg-[#9b87f5] text-white shadow'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Tarjetas</span>
            </button>
            <button
              onClick={() => setViewMode('graph')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                viewMode === 'graph'
                  ? 'bg-[#9b87f5] text-white shadow'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">Grafo</span>
            </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Graph view ─────────────────────────────────────────────── */}
      {viewMode === 'graph' ? (
        <div className="flex-1 px-3 sm:px-8 pb-4 flex justify-center" style={{ minHeight: 'calc(100vh - 220px)' }}>
          <div className="bg-white rounded-2xl shadow-lg overflow-hidden w-full max-w-screen-2xl h-full" style={{ minHeight: 'calc(100vh - 240px)' }}>
            <GraphView />
          </div>
        </div>
      ) : (
      <div className="flex-1 p-4 sm:p-8 pt-0">
      <div className="max-w-screen-2xl mx-auto">

        {filteredTopics.length === 0 ? (
          <p className="text-center text-foreground/60">
            {searchQuery ? 'No se encontraron documentos para esta búsqueda.' : 'No hay documentos todavía. Añade información desde el Inbox.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {filteredTopics.map((topic) => (
              <div
                key={topic.name}
                onClick={() => setSelectedTopic(topic)}
                className="p-4 sm:p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:-rotate-1 cursor-pointer"
                style={{ backgroundColor: topic.color, minHeight: '160px' }}
              >
                <h3 className="text-xl mb-4 text-white pb-3 border-b border-white/30" style={{ fontWeight: 600 }}>
                  {topic.name}
                </h3>

                <div className="space-y-2">
                  {topic.documents.length > 0 ? (
                    topic.documents.slice(0, 4).map((doc) => (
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
                  {topic.documents.length > 4 && (
                    <p className="text-xs text-white/60 text-center">
                      +{topic.documents.length - 4} más
                    </p>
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
      )}

      {/* ── Popup de detalle del tema ─────────────────────────────────── */}
      {selectedTopic && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedTopic(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between p-6 rounded-t-2xl"
              style={{ backgroundColor: selectedTopic.color }}
            >
              <div>
                <h3 className="text-xl text-white font-semibold">{selectedTopic.name}</h3>
                <p className="text-sm text-white/80 mt-1">
                  {selectedTopic.documents.length}{' '}
                  {selectedTopic.documents.length === 1 ? 'documento' : 'documentos'}
                </p>
              </div>
              <button
                onClick={() => setSelectedTopic(null)}
                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* File list */}
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {selectedTopic.documents.length === 0 ? (
                <div className="p-10 text-center text-foreground/50">
                  No hay documentos en este tema
                </div>
              ) : (
                selectedTopic.documents.map((doc) => {
                  const Icon = getIconForType(doc.type);
                  const color = getColorForType(doc.type);

                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleDocClick(doc)}
                      className="p-4 hover:bg-secondary/50 cursor-pointer transition-colors flex items-start gap-3"
                    >
                      {/* Icono */}
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${color}20` }}
                      >
                        <Icon className="w-5 h-5" style={{ color }} />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{doc.name}</p>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {/* Tipo badge */}
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-full text-white uppercase tracking-wide"
                            style={{ backgroundColor: color }}
                          >
                            {DOC_TYPE_LABELS[doc.type] ?? doc.type}
                          </span>

                          {/* Subcategorías */}
                          {doc.subcategories.map((sub) => (
                            <span
                              key={sub}
                              className="text-[10px] bg-secondary text-foreground/60 px-2 py-0.5 rounded-full"
                            >
                              {sub}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Action hint */}
                      <div className="shrink-0 self-center">
                        {doc.type === 'enlace' || doc.type === 'archivo' ? (
                          <ExternalLink className="w-4 h-4 text-foreground/30" />
                        ) : doc.type === 'audio' ? (
                          <Play className="w-4 h-4 text-foreground/30" />
                        ) : (
                          <FileText className="w-4 h-4 text-foreground/30" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-border flex justify-end">
              <button
                onClick={() => setSelectedTopic(null)}
                className="px-5 py-2 rounded-xl text-white text-sm font-medium"
                style={{ backgroundColor: selectedTopic.color }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal visor de documento (audio / texto) ──────────────────── */}
      {viewingDocument && (
        <div
          className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4"
          onClick={() => { setViewingDocument(null); setIsPlaying(false); }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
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
                onClick={() => { setViewingDocument(null); setIsPlaying(false); }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Subcategorías */}
            {viewingDocument.subcategories.length > 0 && (
              <div className="px-6 pt-4 flex flex-wrap gap-1.5">
                {viewingDocument.subcategories.map((sub) => (
                  <span
                    key={sub}
                    className="text-xs bg-secondary text-foreground/60 px-2.5 py-1 rounded-full"
                  >
                    {sub}
                  </span>
                ))}
              </div>
            )}

            {/* Body */}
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
                    <audio controls className="w-full" src={viewingDocument.audioUrl}>
                      Tu navegador no soporta el elemento de audio.
                    </audio>
                  </div>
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

            {/* Footer */}
            <div className="flex justify-end gap-3 p-6 border-t border-border">
              <button
                onClick={() => { setViewingDocument(null); setIsPlaying(false); }}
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
