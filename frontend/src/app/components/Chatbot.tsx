import { useState } from 'react';
import { Send, ChevronLeft, ChevronRight, FileText, Tag } from 'lucide-react';
import { documents, topics, exampleQuestions, Message } from '../data/mockData';

export function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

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

  // Filtrar documentos según el tema seleccionado
  const filteredDocuments = selectedTopicId
    ? documents.filter((doc) => doc.topics.includes(selectedTopicId))
    : documents;

  const handleTopicClick = (topicId: string) => {
    // Si ya está seleccionado, deseleccionar
    setSelectedTopicId(selectedTopicId === topicId ? null : topicId);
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
              {selectedTopicId && (
                <div className="mb-3 pb-2 border-b border-border">
                  <button
                    onClick={() => setSelectedTopicId(null)}
                    className="text-xs text-primary hover:underline"
                  >
                    ✕ Limpiar filtro
                  </button>
                </div>
              )}
              <div className="space-y-1.5">
                {filteredDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-2 hover:bg-secondary rounded-lg cursor-pointer transition-colors text-xs"
                  >
                    {doc.name}
                  </div>
                ))}
              </div>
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
                {exampleQuestions.map((question, index) => (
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
              <div className="space-y-1.5">
                {topics.map((topic) => {
                  const isSelected = selectedTopicId === topic.id;
                  return (
                    <div
                      key={topic.id}
                      className={`p-2 rounded-lg cursor-pointer transition-all text-xs ${
                        isSelected ? 'ring-2 ring-offset-1 shadow-sm' : ''
                      }`}
                      style={{
                        backgroundColor: isSelected ? topic.color : `${topic.color}20`,
                        color: isSelected ? '#ffffff' : topic.color,
                        ringColor: topic.color,
                      }}
                      onClick={() => handleTopicClick(topic.id)}
                    >
                      {topic.name}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}