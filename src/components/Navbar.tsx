import React, { useState } from 'react';
import { Menu, X, ChevronRight } from 'lucide-react';
import type { AppView, User } from '../types';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  user,
  onOpenAuth,
  onLogout,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ view: AppView; label: string }> = [
    { view: 'home', label: 'Início' },
    { view: 'curriculum', label: 'Formação' },
    { view: 'materials', label: 'Materiais' },
    { view: 'business', label: 'Meu Negócio' },
    { view: 'recipes', label: 'Receitas' },
    ...(user?.role === 'admin'
      ? [{ view: 'admin' as AppView, label: 'Administração' }]
      : [{ view: 'progress' as AppView, label: 'Progresso' }]),
  ];

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E8B7C5]/60 shadow-xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Top-Left Mandatory Menu Zone */}
          <div className="flex items-center gap-2 sm:gap-6 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] -ml-1 inline-flex items-center justify-center rounded-lg text-[#873B5C] hover:bg-[#F6DCE4]/60 transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <button
              type="button"
              onClick={() => handleNav('home')}
              className="font-display text-[clamp(0.9rem,3.4vw,1.22rem)] tracking-wide text-[#873B5C] truncate cursor-pointer text-left min-w-0 leading-none"
            >
              CONFEITEIRA MILIONÁRIA
            </button>

            <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#493A3D]">
              {navItems.map((item) => {
                const active = currentView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleNav(item.view)}
                    className={`whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer border-b-2 ${
                      active
                        ? 'text-[#873B5C] border-[#D96B91] font-semibold'
                        : 'text-[#493A3D]/80 border-transparent hover:text-[#873B5C] hover:border-[#E8B7C5]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-gradient-to-r from-[#873B5C] to-[#D96B91] rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                {user.name.split(' ')[0]} · Conta
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-gradient-to-r from-[#873B5C] to-[#D96B91] rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <span className="sm:hidden">Entrar</span>
                <span className="hidden sm:inline">Entrar / Registar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* High-Z-Index Left Slide-Over Drawer for Mobile & Tablet */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#32211E]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[84%] max-w-xs bg-[#FFFFFF] h-full shadow-2xl border-r border-[#E8B7C5] flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="px-5 h-16 border-b border-[#E8B7C5]/50 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white flex items-center justify-between">
                <span className="font-display text-base tracking-wide">CONFEITEIRA MILIONÁRIA</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Fechar menu"
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 space-y-1">
                {[
                  { view: 'home' as AppView, label: 'Página Inicial' },
                  { view: 'curriculum' as AppView, label: 'Formação Completa (7 Fases)' },
                  { view: 'materials' as AppView, label: 'Materiais Adicionais' },
                  { view: 'business' as AppView, label: 'O Meu Negócio (Central)' },
                  { view: 'recipes' as AppView, label: 'Livro Digital de Receitas' },
                  { view: 'progress' as AppView, label: 'Meu Progresso e Certificado' },
                  { view: 'checkout' as AppView, label: 'Assinatura e Pagamentos' },
                  ...(user ? [{ view: 'profile' as AppView, label: 'Meu Perfil' }] : []),
                  ...(user?.role === 'admin'
                    ? [{ view: 'admin' as AppView, label: 'Painel Administrativo' }]
                    : []),
                ].map((item) => {
                  const active = currentView === item.view;
                  return (
                    <button
                      key={item.view}
                      type="button"
                      onClick={() => handleNav(item.view)}
                      className={`w-full min-h-[46px] px-4 rounded-xl text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F6DCE4] text-[#873B5C] font-semibold'
                          : 'text-[#493A3D] hover:bg-[#FFF9F4]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronRight className="w-4 h-4 text-[#D96B91]" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 border-t border-[#E8B7C5]/40 bg-[#FFF9F4] space-y-2">
              {user ? (
                <>
                  <p className="text-xs text-[#493A3D]/80 truncate">
                    Sessão: <strong className="text-[#873B5C]">{user.email}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-[#873B5C] border border-[#E8B7C5] bg-white rounded-lg cursor-pointer"
                  >
                    Terminar Sessão
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#873B5C] to-[#D96B91] rounded-lg cursor-pointer"
                >
                  Entrar ou Criar Conta
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
