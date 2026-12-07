import React, { useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './api';
import type { AppView, PhaseItem, SubscriptionPlan, User, UserProfile } from './types';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { ForcedPasswordChangeModal } from './components/ForcedPasswordChangeModal';
import { HomeNetflix } from './components/HomeNetflix';
import { CurriculumView } from './components/CurriculumView';
import { AdditionalMaterialsView } from './components/AdditionalMaterialsView';
import { LessonPlayer } from './components/LessonPlayer';
import { BusinessCentral } from './components/BusinessCentral';
import { RecipeBook } from './components/RecipeBook';
import { ProgressAndProfile } from './components/ProgressAndProfile';
import { SubscriptionCheckout } from './components/SubscriptionCheckout';
import { AdminPanel } from './components/AdminPanel';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<number>(1);
  const [authOpen, setAuthOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [phases, setPhases] = useState<PhaseItem[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [totalLessons, setTotalLessons] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(0);

  const loadOverview = async () => {
    try {
      const data = await apiFetch<{
        settings: Record<string, string>;
        plans: SubscriptionPlan[];
        phases: PhaseItem[];
        total_lessons: number;
        completed_lessons: number;
      }>('/api/public/overview');
      setSettings(data.settings || {});
      setPlans(data.plans || []);
      setPhases(data.phases || []);
      setTotalLessons(data.total_lessons || 0);
      setCompletedLessons(data.completed_lessons || 0);
    } catch {
      // Initial fallback handled cleanly
    }
  };

  const loadSession = async () => {
    try {
      const me = await apiFetch<{ user: User | null; profile: UserProfile | null }>('/api/auth/me');
      setUser(me.user);
      setProfile(me.profile);
    } catch {
      setUser(null);
      setProfile(null);
    }
  };

  useEffect(() => {
    loadSession().then(loadOverview);
  }, []);

  const handleOpenLesson = (lessonId: number) => {
    const alreadyInPlayer = view === 'lesson';
    setSelectedLessonId(lessonId);
    setView('lesson');
    if (!alreadyInPlayer) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setView('home');
    loadOverview();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F4] text-[#493A3D]">
      <Navbar
        currentView={view}
        onNavigate={handleNavigate}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {view === 'home' && (
          <HomeNetflix
            phases={phases}
            user={user}
            totalLessons={totalLessons}
            completedLessons={completedLessons}
            onOpenLesson={handleOpenLesson}
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'curriculum' && (
          <CurriculumView
            phases={phases}
            user={user}
            onOpenLesson={handleOpenLesson}
            onGoCheckout={() => handleNavigate('checkout')}
          />
        )}

        {view === 'materials' && (
          <AdditionalMaterialsView
            user={user}
            phases={phases}
            onGoCheckout={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'lesson' && (
          <LessonPlayer
            lessonId={selectedLessonId}
            user={user}
            onBack={() => handleNavigate('curriculum')}
            onOpenLesson={handleOpenLesson}
            onProgressChanged={loadOverview}
            onGoCheckout={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'business' && (
          <BusinessCentral
            user={user}
            onGoCheckout={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'recipes' && (
          <RecipeBook
            user={user}
            onGoCheckout={() => handleNavigate('checkout')}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {(view === 'progress' || view === 'profile') && (
          <ProgressAndProfile
            mode={view}
            user={user}
            profile={profile}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenLesson={handleOpenLesson}
            onNavigate={handleNavigate}
            onProfileSaved={loadSession}
            onLogout={handleLogout}
          />
        )}

        {view === 'checkout' && (
          <SubscriptionCheckout
            plans={plans}
            settings={settings}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onSubscriptionUpdated={(u) => {
              setUser(u);
              loadOverview();
            }}
            onGoHome={() => handleNavigate('home')}
          />
        )}

        {view === 'admin' && <AdminPanel user={user} onContentChanged={loadOverview} />}
      </main>

      <footer className="border-t border-[#E8B7C5]/60 bg-[#FFFFFF] py-8 print:hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#493A3D]/80">
          <div>
            <p className="font-display text-sm text-[#873B5C]">CONFEITEIRA MILIONÁRIA</p>
            <p>Academia Digital de Produção, Empreendedorismo, Marketing e Vendas</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => handleNavigate('curriculum')} className="hover:text-[#873B5C] cursor-pointer">
              Formação
            </button>
            <button type="button" onClick={() => handleNavigate('materials')} className="hover:text-[#873B5C] cursor-pointer">
              Materiais Adicionais
            </button>
            <button type="button" onClick={() => handleNavigate('checkout')} className="hover:text-[#873B5C] cursor-pointer">
              Assinatura
            </button>
            <button type="button" onClick={() => handleNavigate('business')} className="hover:text-[#873B5C] cursor-pointer">
              Meu Negócio
            </button>
            {!user && (
              <button type="button" onClick={() => setAuthOpen(true)} className="hover:text-[#873B5C] cursor-pointer">
                Entrar / Registar
              </button>
            )}
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(u) => {
          setUser(u);
          loadSession();
          loadOverview();
        }}
      />

      {user && user.must_change_password === 1 && (
        <ForcedPasswordChangeModal
          user={user}
          onPasswordChanged={() => {
            loadSession();
          }}
        />
      )}
    </div>
  );
}
