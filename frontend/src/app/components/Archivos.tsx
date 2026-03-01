import { useState, useEffect } from 'react';
import { Link2, FileText, Mic, StickyNote, Plus, X, Upload, ExternalLink, Play, Pause, Loader2, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { ingest, fetchEntries, deleteEntry, IngestResponse, EntryResponse } from '../api/ingest';

export interface Document {
  id: string;
  name: string;
  type: 'enlace' | 'archivo' | 'audio' | 'texto';
  mainCategory: string;
  subcategories: string[];
  url?: string;
  content?: string;
  audioUrl?: string;
}

type FileType = 'todos' | 'enlace' | 'archivo' | 'audio' | 'texto';
type AddDocumentTab = 'enlace' | 'texto' | 'archivo';

const DOC_TYPE_LABELS: Record<string, string> = {
  enlace: 'Enlace',
  archivo: 'Documento',
  audio: 'Audio',
  texto: 'Texto',
};

export function Archivos() {
  const [selectedType, setSelectedType] = useState<FileType>('todos');
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeTab, setActiveTab] = useState<AddDocumentTab>('enlace');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [viewingDocument, setViewingDocument] = useState<Document | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });

  const mapTypeToFrontend = (backendType: string): Document['type'] => {
    const raw = backendType.replace(/^InputType\./i, '').toLowerCase();
    switch (raw) {
      case 'youtube':
      case 'web':
        return 'enlace';
      case 'audio':
        return 'audio';
      case 'document':
        return 'archivo';
      case 'text':
        return 'texto';
      default:
        return 'texto';
    }
  };

  const entryToDocument = (entry: EntryResponse): Document => {
    const frontType = mapTypeToFrontend(entry.type);
    const name =
      (entry.metadata?.title as string) ??
      (entry.metadata?.filename as string) ??
      entry.content?.slice(0, 60) ??
      'Sin título';

    // audio / archivo → file_url, enlace (web/youtube) → source_url
    const resolvedUrl =
      frontType === 'archivo' || frontType === 'audio'
        ? entry.file_url ?? undefined
        : entry.source_url ?? undefined;

    return {
      id: entry.id,
      name,
      type: frontType,
      mainCategory: entry.main_category ?? 'General',
      subcategories: entry.subcategories ?? [],
      ...(frontType === 'enlace' ? { url: resolvedUrl } : {}),
      ...(frontType === 'archivo' ? { url: resolvedUrl } : {}),
      ...(frontType === 'audio' ? { audioUrl: resolvedUrl } : {}),
      ...(frontType === 'texto' ? { content: entry.content } : {}),
    };
  };

  useEffect(() => {
    setIsLoading(true);
    fetchEntries()
      .then((entries) => setDocuments(entries.map(entryToDocument)))
      .catch((err) => console.error('Error loading entries:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const fileTypes = [
    { id: 'todos' as FileType, label: 'Todos', icon: FileText },
    { id: 'enlace' as FileType, label: 'Enlaces', icon: Link2 },
    { id: 'archivo' as FileType, label: 'Archivos', icon: FileText },
    { id: 'audio' as FileType, label: 'Audios', icon: Mic },
    { id: 'texto' as FileType, label: 'Notas', icon: StickyNote },
  ];

  const getIconForType = (type: Document['type']) => {
    switch (type) {
      case 'enlace':
        return Link2;
      case 'archivo':
        return FileText;
      case 'audio':
        return Mic;
      case 'texto':
        return StickyNote;
      default:
        return FileText;
    }
  };

  const getColorForType = (type: Document['type']) => {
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

  const filteredDocuments =
    selectedType === 'todos'
      ? documents
      : documents.filter((doc) => doc.type === selectedType);

  const handleSubmit = async () => {
    setSubmitError(null);
    setSubmitSuccess(false);
    setIsSubmitting(true);

    try {
      let response: IngestResponse;

      if (activeTab === 'enlace') {
        if (!urlInput.trim()) { setSubmitError('Introduce una URL'); setIsSubmitting(false); return; }
        response = await ingest({ url: urlInput.trim() });
      } else if (activeTab === 'texto') {
        if (!textInput.trim()) { setSubmitError('Escribe algo de texto'); setIsSubmitting(false); return; }                                                                                                                                 
        response = await ingest({ text: textInput.trim() });
      } else {
        if (selectedFiles.length === 0) { setSubmitError('Selecciona al menos un archivo'); setIsSubmitting(false); return; }

        // Upload multiple files sequentially
        setUploadProgress({ done: 0, total: selectedFiles.length });
        const newDocs: Document[] = [];
        const errors: string[] = [];

        for (const file of selectedFiles) {
          try {
            const resp = await ingest({ file });
            const ft = mapTypeToFrontend(resp.type);
            const rUrl = ft === 'archivo' || ft === 'audio'
              ? (resp.metadata?.file_url as string) ?? undefined
              : undefined;
            newDocs.push({
              id: resp.entry_id,
              name: (resp.metadata?.title as string) ?? (resp.metadata?.filename as string) ?? file.name,
              type: ft,
              mainCategory: resp.main_category ?? 'General',
              subcategories: resp.subcategories ?? [],
              ...(ft === 'enlace' ? { url: rUrl } : {}),
              ...(ft === 'archivo' ? { url: rUrl } : {}),
              ...(ft === 'audio' ? { audioUrl: rUrl } : {}),
              ...(ft === 'texto' ? { content: resp.content } : {}),
            });
          } catch (err: unknown) {
            errors.push(`${file.name}: ${err instanceof Error ? err.message : 'Error'}`);
          }
          setUploadProgress((p) => ({ ...p, done: p.done + 1 }));
        }

        if (newDocs.length > 0) setDocuments((prev) => [...newDocs, ...prev]);
        if (errors.length > 0 && newDocs.length === 0) {
          setSubmitError(errors.join('\n'));
          setIsSubmitting(false);
          return;
        }
        if (errors.length > 0) {
          setSubmitError(`${newDocs.length} subidos, ${errors.length} fallidos:\n${errors.join('\n')}`);
        }

        setSubmitSuccess(true);
        setTimeout(() => {
          setShowAddModal(false);
          setUrlInput('');
          setTextInput('');
          setSelectedFiles([]);
          setActiveTab('enlace');
          setSubmitSuccess(false);
          setUploadProgress({ done: 0, total: 0 });
        }, 1200);
        return;
      }

      // Single item (enlace / texto) — build doc from response
      const frontType = mapTypeToFrontend(response.type);
      const resolvedUrl =
        frontType === 'archivo' || frontType === 'audio'
          ? (response.metadata?.file_url as string) ?? undefined
          : activeTab === 'enlace' ? urlInput : undefined;
      const newDoc: Document = {
        id: response.entry_id,
        name:
          (response.metadata?.title as string) ??
          (response.metadata?.filename as string) ??
          (activeTab === 'enlace' ? urlInput : textInput.slice(0, 60)),
        type: frontType,
        mainCategory: response.main_category ?? 'General',
        subcategories: response.subcategories ?? [],
        ...(frontType === 'enlace' ? { url: resolvedUrl } : {}),
        ...(frontType === 'archivo' ? { url: resolvedUrl } : {}),
        ...(frontType === 'audio' ? { audioUrl: resolvedUrl } : {}),
        ...(frontType === 'texto' ? { content: response.content } : {}),
      };
      setDocuments((prev) => [newDoc, ...prev]);

      setSubmitSuccess(true);
      setTimeout(() => {
        setShowAddModal(false);
        setUrlInput('');
        setTextInput('');
        setSelectedFiles([]);
        setActiveTab('enlace');
        setSubmitSuccess(false);
      }, 1200);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Error al procesar');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleDelete = async (e: React.MouseEvent, docId: string) => {
    e.stopPropagation();
    if (!confirm('¿Estás seguro de que quieres eliminar este documento?')) return;
    setDeletingId(docId);
    try {
      await deleteEntry(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      console.error('Error deleting:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDocumentClick = (doc: Document) => {
    if (doc.type === 'enlace' && doc.url) {
      if (doc.url.startsWith('http://') || doc.url.startsWith('https://')) {
        window.open(doc.url, '_blank', 'noopener,noreferrer');
      }
    } else if (doc.type === 'archivo' && doc.url) {
      if (doc.url.startsWith('http://') || doc.url.startsWith('https://')) {
        window.open(doc.url, '_blank', 'noopener,noreferrer');
      }
    } else if (doc.type === 'audio' || doc.type === 'texto') {
      // Mostrar modal para audio o texto
      setViewingDocument(doc);
      setIsPlaying(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] p-4 sm:p-8">
      <div className="max-w-screen-xl mx-auto">
        <div className="flex items-center justify-between mb-6 sm:mb-8 gap-3">
          <h2 className="text-lg sm:text-2xl" style={{ color: '#9b87f5', fontWeight: 600 }}>
            Inbox
          </h2>
          
          {/* Botón para añadir información */}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-3 sm:px-5 py-2.5 sm:py-3 bg-primary text-white rounded-xl hover:shadow-lg transition-all shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">Añadir Información</span>
          </button>
        </div>

        {/* Filtros de tipo */}
        <div className="flex flex-wrap gap-2 sm:gap-3 mb-6 sm:mb-8">
          {fileTypes.map((type) => {
            const Icon = type.icon;
            const isSelected = selectedType === type.id;

            return (
              <button
                key={type.id}
                onClick={() => setSelectedType(type.id)}
                title={type.label}
                className={`
                  flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-3 rounded-xl transition-all text-sm sm:text-base
                  ${
                    isSelected
                      ? 'bg-primary text-white shadow-md'
                      : 'bg-white border-2 border-border hover:border-primary hover:shadow-sm'
                  }
                `}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{type.label}</span>
              </button>
            );
          })}
        </div>

        {/* Lista de archivos */}
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center gap-3 text-foreground/60">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p>Cargando documentos…</p>
            </div>
          ) : filteredDocuments.length > 0 ? (
            <div className="divide-y divide-border">
              {filteredDocuments.map((doc) => {
                const Icon = getIconForType(doc.type);
                const color = getColorForType(doc.type);

                return (
                  <div
                    key={doc.id}
                    className="p-3 sm:p-5 hover:bg-secondary/50 transition-colors cursor-pointer flex items-center gap-3 sm:gap-4"
                    onClick={() => handleDocumentClick(doc)}
                  >
                    {/* Icono del tipo */}
                    <div
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${color}20` }}
                    >
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" style={{ color }} />
                    </div>

                    {/* Información del archivo */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium mb-1 truncate">{doc.name}</h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block text-xs px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: color }}
                        >
                          {DOC_TYPE_LABELS[doc.type] ?? doc.type}
                        </span>
                        <span className="text-xs text-foreground/50">·</span>
                        <span className="text-xs font-medium text-foreground/70">{doc.mainCategory}</span>
                        {doc.subcategories.length > 0 && (
                          <>
                            <span className="text-xs text-foreground/50">·</span>
                            {doc.subcategories.map((sub) => (
                              <span
                                key={sub}
                                className="text-xs bg-secondary text-foreground/60 px-2 py-0.5 rounded-full"
                              >
                                {sub}
                              </span>
                            ))}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Badge de categoría */}
                    <div className="bg-accent text-accent-foreground px-3 py-1 rounded-full text-sm whitespace-nowrap hidden md:block">
                      {doc.mainCategory}
                    </div>

                    {/* Botón eliminar */}
                    <button
                      onClick={(e) => handleDelete(e, doc.id)}
                      disabled={deletingId === doc.id}
                      className="p-2 rounded-lg text-foreground/40 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
                      title="Eliminar"
                    >
                      {deletingId === doc.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center text-foreground/60">
              <p>No hay archivos de este tipo</p>
            </div>
          )}
        </div>

        {/* Resumen */}
        <div className="mt-6 text-center text-sm text-foreground/60">
          Mostrando {filteredDocuments.length} de {documents.length} archivos
        </div>
      </div>

      {/* Modal para añadir información */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header del modal */}
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h3 className="text-xl" style={{ color: '#9b87f5', fontWeight: 600 }}>
                Añadir Nueva Información
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-border">
              <button
                onClick={() => setActiveTab('enlace')}
                className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-4 transition-colors ${
                  activeTab === 'enlace'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
                title="Enlace"
              >
                <Link2 className="w-4 h-4" />
                <span className="hidden sm:inline">Enlace</span>
              </button>
              <button
                onClick={() => setActiveTab('texto')}
                className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-4 transition-colors ${
                  activeTab === 'texto'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
                title="Texto"
              >
                <StickyNote className="w-4 h-4" />
                <span className="hidden sm:inline">Texto</span>
              </button>
              <button
                onClick={() => setActiveTab('archivo')}
                className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-4 transition-colors ${
                  activeTab === 'archivo'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
                title="Archivo"
              >
                <Upload className="w-4 h-4" />
                <span className="hidden sm:inline">Archivo</span>
              </button>
            </div>

            {/* Contenido del tab */}
            <div className="p-6">
              {activeTab === 'enlace' && (
                <div>
                  <label className="block text-sm font-medium mb-2">URL del enlace</label>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://ejemplo.com/articulo"
                    className="w-full px-4 py-3 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              )}

              {activeTab === 'texto' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Texto plano</label>
                  <textarea
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Escribe o pega tu texto aquí..."
                    rows={6}
                    className="w-full px-4 py-3 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                  />
                </div>
              )}

              {activeTab === 'archivo' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Seleccionar archivo</label>
                  <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary transition-colors">
                    <input
                      type="file"
                      multiple
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                      accept=".mp3,.wav,.m4a,.ogg,.flac,.pdf,.docx,.doc,.txt,.md,.csv"
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer flex flex-col items-center gap-3"
                    >
                      <Upload className="w-12 h-12 text-primary" />
                      {selectedFiles.length > 0 ? (
                        <div className="text-center">
                          <p className="font-medium text-primary">
                            {selectedFiles.length} archivo{selectedFiles.length !== 1 ? 's' : ''} seleccionado{selectedFiles.length !== 1 ? 's' : ''}
                          </p>
                          <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
                            {selectedFiles.map((f, i) => (
                              <p key={i} className="text-xs text-foreground/60 truncate">
                                {f.name} ({(f.size / 1024).toFixed(0)} KB)
                              </p>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium">Haz clic para seleccionar archivos</p>
                          <p className="text-sm text-foreground/60 mt-1">
                            Puedes seleccionar varios a la vez
                          </p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Footer con botones */}
            <div className="flex flex-col gap-3 p-6 border-t border-border">
              {submitError && (
                <div className="flex items-center gap-2 text-red-600 bg-red-50 px-4 py-2 rounded-lg text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}
              {submitSuccess && (
                <div className="flex items-center gap-2 text-green-600 bg-green-50 px-4 py-2 rounded-lg text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>¡Información guardada correctamente!</span>
                </div>
              )}
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => { setShowAddModal(false); setSubmitError(null); setSubmitSuccess(false); }}
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-secondary text-secondary-foreground rounded-xl hover:bg-accent transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || submitSuccess}
                  className="px-6 py-3 bg-primary text-white rounded-xl hover:shadow-xl hover:scale-105 hover:bg-[#8b77e5] transition-all duration-200 disabled:opacity-60 disabled:hover:scale-100 flex items-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitSuccess
                    ? 'Guardado ✓'
                    : isSubmitting && uploadProgress.total > 0
                      ? `Subiendo ${uploadProgress.done}/${uploadProgress.total}…`
                      : isSubmitting
                        ? 'Procesando…'
                        : 'Guardar Información'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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