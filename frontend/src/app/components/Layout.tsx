import { Link, Outlet, useLocation } from 'react-router';
import { MessageSquare, LayoutDashboard, FolderOpen, Github } from 'lucide-react';

export function Layout() {
  const location = useLocation();

  const tabs = [
    { name: 'Chatbot', path: '/', icon: MessageSquare },
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Inbox', path: '/archivos', icon: FolderOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header con pestañas */}
      <header className="bg-white border-b border-border shadow-sm sticky top-0 z-50">
        <div className="max-w-screen-2xl mx-auto px-3 sm:px-6 py-2 sm:py-3">
          {/* Título y pestañas en la misma línea */}
          <div className="flex items-center justify-between">
            <h1 className="text-lg sm:text-2xl tracking-tight" style={{ color: '#9b87f5', fontWeight: 600 }}>
              bREIIn
            </h1>
            
            {/* Pestañas de navegación */}
            <nav className="flex gap-1 sm:gap-2">
              {tabs.map((tab) => {
                const isActive = location.pathname === tab.path;
                const Icon = tab.icon;
                
                return (
                  <Link
                    key={tab.path}
                    to={tab.path}
                    className={`
                      flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 rounded-xl transition-all text-sm sm:text-base
                      ${isActive 
                        ? 'bg-primary text-white shadow-md' 
                        : 'bg-secondary text-secondary-foreground hover:bg-accent'
                      }
                    `}
                    title={tab.name}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{tab.name}</span>
                  </Link>
                );
              })}
            </nav>

            <a
              href="https://github.com/efds24/bREIIn"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-xl text-foreground/50 hover:text-foreground hover:bg-secondary transition-colors"
              title="Ver en GitHub"
            >
              <Github className="w-5 h-5" />
            </a>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}