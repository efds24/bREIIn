import { Link, Outlet, useLocation } from 'react-router';
import { MessageSquare, LayoutDashboard, FolderOpen, Github, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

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

            <div className="flex items-center gap-1">
              <a
                href="https://github.com/efds24/bREIIn"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl text-foreground/50 hover:text-foreground hover:bg-secondary transition-colors"
                title="Ver en GitHub"
              >
                <Github className="w-5 h-5" />
              </a>

              {/* User menu */}
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 p-2 rounded-xl hover:bg-secondary transition-colors"
                  title={user?.name ?? 'Usuario'}
                >
                  <div className="w-7 h-7 rounded-full bg-primary/15 flex items-center justify-center">
                    <span className="text-xs font-semibold text-primary">
                      {user?.name?.charAt(0).toUpperCase() ?? 'U'}
                    </span>
                  </div>
                  <span className="hidden md:inline text-sm text-foreground/70 max-w-[120px] truncate">
                    {user?.name}
                  </span>
                </button>

                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                    <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-xl border border-border shadow-xl z-50 overflow-hidden">
                      <div className="p-3 border-b border-border">
                        <p className="text-sm font-medium truncate">{user?.name}</p>
                        <p className="text-xs text-foreground/50 truncate">{user?.email}</p>
                      </div>
                      <button
                        onClick={() => { setShowUserMenu(false); logout(); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Cerrar sesión
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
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