import { useState } from 'react';
import { Link2, FileText, Mic, StickyNote, Plus, X, Upload, ExternalLink, Play, Pause } from 'lucide-react';
import { documents, Document } from '../data/mockData';

type FileType = 'todos' | 'enlace' | 'archivo' | 'audio' | 'texto';
type AddDocumentTab = 'enlace' | 'texto' | 'archivo';

export function Archivos() {
  const [selectedType, setSelectedType] = useState<FileType>('todos');
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeTab, setActiveTab] = useState<AddDocumentTab>('enlace');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [viewingDocument, setViewingDocument] = useState<Document | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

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

  const handleSubmit = () => {
    // Aquí se manejará el envío al backend
    console.log('Documento añadido:', { activeTab, urlInput, textInput, selectedFile });
    // Resetear y cerrar modal
    setShowAddModal(false);
    setUrlInput('');
    setTextInput('');
    setSelectedFile(null);
    setActiveTab('enlace');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleDocumentClick = (doc: Document) => {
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
    <div className="min-h-[calc(100vh-140px)] p-8">
      <div className="max-w-screen-xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl" style={{ color: '#9b87f5', fontWeight: 600 }}>
            Inbox
          </h2>
          
          {/* Botón para añadir información */}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-5 py-3 bg-primary text-white rounded-xl hover:shadow-lg transition-all"
          >
            <Plus className="w-5 h-5" />
            <span>Añadir Información</span>
          </button>
        </div>

        {/* Filtros de tipo */}
        <div className="flex flex-wrap gap-3 mb-8">
          {fileTypes.map((type) => {
            const Icon = type.icon;
            const isSelected = selectedType === type.id;

            return (
              <button
                key={type.id}
                onClick={() => setSelectedType(type.id)}
                className={`
                  flex items-center gap-2 px-5 py-3 rounded-xl transition-all
                  ${
                    isSelected
                      ? 'bg-primary text-white shadow-md'
                      : 'bg-white border-2 border-border hover:border-primary hover:shadow-sm'
                  }
                `}
              >
                <Icon className="w-4 h-4" />
                <span>{type.label}</span>
              </button>
            );
          })}
        </div>

        {/* Lista de archivos */}
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          {filteredDocuments.length > 0 ? (
            <div className="divide-y divide-border">
              {filteredDocuments.map((doc) => {
                const Icon = getIconForType(doc.type);
                const color = getColorForType(doc.type);

                return (
                  <div
                    key={doc.id}
                    className="p-5 hover:bg-secondary/50 transition-colors cursor-pointer flex items-center gap-4"
                    onClick={() => handleDocumentClick(doc)}
                  >
                    {/* Icono del tipo */}
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${color}20` }}
                    >
                      <Icon className="w-6 h-6" style={{ color }} />
                    </div>

                    {/* Información del archivo */}
                    <div className="flex-1">
                      <h3 className="font-medium mb-1">{doc.name}</h3>
                      <p className="text-sm text-foreground/60 capitalize">{doc.type}</p>
                    </div>

                    {/* Badge de número de temas */}
                    <div className="bg-accent text-accent-foreground px-3 py-1 rounded-full text-sm">
                      {doc.topics.length} {doc.topics.length === 1 ? 'tema' : 'temas'}
                    </div>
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
                className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 transition-colors ${
                  activeTab === 'enlace'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
              >
                <Link2 className="w-4 h-4" />
                <span>Enlace</span>
              </button>
              <button
                onClick={() => setActiveTab('texto')}
                className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 transition-colors ${
                  activeTab === 'texto'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
              >
                <StickyNote className="w-4 h-4" />
                <span>Texto</span>
              </button>
              <button
                onClick={() => setActiveTab('archivo')}
                className={`flex-1 flex items-center justify-center gap-2 px-6 py-4 transition-colors ${
                  activeTab === 'archivo'
                    ? 'border-b-2 border-primary text-primary bg-primary/5'
                    : 'text-foreground/60 hover:bg-secondary/50'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Archivo</span>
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
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                    />
                    <label
                      htmlFor="file-upload"
                      className="cursor-pointer flex flex-col items-center gap-3"
                    >
                      <Upload className="w-12 h-12 text-primary" />
                      {selectedFile ? (
                        <div>
                          <p className="font-medium text-primary">{selectedFile.name}</p>
                          <p className="text-sm text-foreground/60 mt-1">
                            {(selectedFile.size / 1024).toFixed(2)} KB
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium">Haz clic para seleccionar un archivo</p>
                          <p className="text-sm text-foreground/60 mt-1">
                            o arrastra y suelta aquí
                          </p>
                        </div>
                      )}
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Footer con botones */}
            <div className="flex justify-end gap-3 p-6 border-t border-border">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-6 py-3 bg-secondary text-secondary-foreground rounded-xl hover:bg-accent transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSubmit}
                className="px-6 py-3 bg-primary text-white rounded-xl hover:shadow-xl hover:scale-105 hover:bg-[#8b77e5] transition-all duration-200"
              >
                Guardar Información
              </button>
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