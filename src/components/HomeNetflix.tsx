import React from 'react';
import { Play, CheckCircle2, Heart, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import type { AppView, ModuleItem, PhaseItem, User } from '../types';
import { SUBSCRIPTION_STATE_LABELS } from '../types';
import { ResilientImage } from './ResilientImage';

interface HomeNetflixProps {
  phases: PhaseItem[];
  user: User | null;
  totalLessons: number;
  completedLessons: number;
  onOpenLesson: (lessonId: number) => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

const METHODOLOGY_STEPS = [
  'Aprender',
  'Produzir',
  'Calcular',
  'Apresentar',
  'Divulgar',
  'Vender',
  'Lucrar',
  'Crescer',
];

const CAROUSEL_ROWS = [
  'Começa aqui',
  'Aprende a produzir',
  'Transforma receitas em produtos',
  'Cria o teu negócio',
  'Aprende a divulgar',
  'Domina as vendas',
  'Aprende a vender na Internet',
  'Gere os teus lucros',
];

export const HomeNetflix: React.FC<HomeNetflixProps> = ({
  phases,
  user,
  totalLessons,
  completedLessons,
  onOpenLesson,
  onNavigate,
  onOpenAuth,
}) => {
  const allModules: Array<ModuleItem & { phase_code: string }> = phases.flatMap((ph) =>
    ph.modules.map((m) => ({ ...m, phase_code: ph.code }))
  );

  const allLessons = allModules.flatMap((m) =>
    m.lessons.map((l) => ({
      ...l,
      module_title: m.title,
      cover_image: m.cover_image,
      phase_code: m.phase_code,
    }))
  );

  const nextIncompleteLesson = allLessons.find((l) => !l.completed) || allLessons[0];
  const favoriteLessons = allLessons.filter((l) => l.is_favorite);
  const inProgressModules = allModules.filter((m) => m.completed_count > 0 && m.completed_count < m.lesson_count);
  const overallPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const isExpired =
    Boolean(user?.subscription_expires_at) &&
    new Date(user!.subscription_expires_at!).getTime() < Date.now();
  const hasPremium =
    user &&
    (user.role === 'admin' ||
      (user.subscription_status === 'active' && user.status === 'active' && !isExpired));

  return (
    <div className="pb-14 sm:pb-16">
      {/* Bold Brand Identity Hero Banner */}
      <section className="relative min-h-[370px] sm:min-h-[440px] lg:min-h-[490px] flex items-end overflow-hidden bg-[#5B403A]">
        <ResilientImage
          src="/src/assets/images/hero_confeitaria_atelier_1796656275572.jpg"
          alt="Confeitaria artesanal e empreendedorismo alimentar"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#3D1B2B]/95 via-[#5B403A]/80 to-[#3D1B2B]/35 sm:to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#3D1B2B]/95 via-[#3D1B2B]/35 to-black/25" />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-8 sm:py-10 lg:py-12">
          <div className="max-w-xl space-y-2.5 sm:space-y-3.5 border-l-[3px] border-[#D6B77A] pl-3.5 sm:pl-5">
            <p className="text-[10px] sm:text-xs font-semibold tracking-[0.12em] sm:tracking-[0.15em] text-[#D6B77A] leading-snug">
              ACADEMIA DIGITAL DE PRODUÇÃO, MARKETING E VENDAS
            </p>

            <h1 className="font-display text-[clamp(1.45rem,4.6vw,2.6rem)] text-white leading-[1.08] tracking-wide">
              CONFEITEIRA MILIONÁRIA
            </h1>

            <p className="text-[clamp(0.8125rem,2.1vw,0.95rem)] text-[#FFF9F4]/95 leading-relaxed max-w-lg">
              Transforma a tua cozinha numa oportunidade de negócio. Lucre sem sair de casa!
            </p>

            {user && (
              <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-[#F6DCE4] tabular-nums">
                <span>
                  Estado: <strong className="text-white">{SUBSCRIPTION_STATE_LABELS[user.subscription_status]}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Progresso: <strong className="text-white">{overallPercent}%</strong> ({completedLessons}/{totalLessons}{' '}
                  aulas)
                </span>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              {hasPremium ? (
                <button
                  type="button"
                  onClick={() => {
                    if (nextIncompleteLesson) onOpenLesson(nextIncompleteLesson.id);
                  }}
                  className="min-h-[44px] sm:min-h-[46px] px-5 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r from-[#D96B91] to-[#873B5C] text-white text-xs sm:text-sm font-semibold rounded-xl hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>Continuar a Minha Jornada</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('checkout')}
                  className="min-h-[44px] sm:min-h-[46px] px-5 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r from-[#D96B91] to-[#873B5C] text-white text-xs sm:text-sm font-semibold rounded-xl hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Solicitar Assinatura Premium</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('curriculum')}
                className="min-h-[44px] sm:min-h-[46px] px-5 py-2.5 sm:py-3 bg-white/15 backdrop-blur-xs text-white border border-[#D6B77A]/60 text-xs sm:text-sm font-semibold rounded-xl hover:bg-white/25 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Explorar Formação</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="min-h-[40px] sm:min-h-[46px] px-4 py-2 text-[#F6DCE4] hover:text-white text-xs sm:text-sm font-semibold text-center cursor-pointer"
                >
                  Entrar / Criar Conta
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Methodology Pathway Strip */}
      <section className="bg-[#FFFFFF] border-b border-[#E8B7C5]/50">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-8 py-3.5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
          <p className="text-[11px] sm:text-xs font-semibold text-[#873B5C] shrink-0 tracking-wider">
            PERCURSO DA ACADEMIA
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[#493A3D]">
            {METHODOLOGY_STEPS.map((step, i) => (
              <React.Fragment key={step}>
                <span className="whitespace-nowrap font-semibold text-[#5B403A]">{step}</span>
                {i < METHODOLOGY_STEPS.length - 1 && (
                  <span className="text-[#D96B91]" aria-hidden="true">
                    →
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* Premium Access Status Banner */}
      {!hasPremium && (
        <section className="max-w-[1440px] mx-auto px-3 sm:px-8 mt-6 sm:mt-8">
          <div className="bg-gradient-to-r from-[#FFF9F4] via-[#FFFFFF] to-[#F6DCE4]/45 border border-[#E8B7C5] rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5 shadow-xs">
            <div className="space-y-1 min-w-0 border-l-[3px] border-[#D96B91] pl-3">
              <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">
                {user
                  ? `ESTADO ACTUAL: ${SUBSCRIPTION_STATE_LABELS[isExpired && user.subscription_status === 'active' ? 'expired' : user.subscription_status].toUpperCase()}`
                  : 'ÁREA EXCLUSIVA DE MEMBROS'}
              </p>
              <h2 className="font-display text-[clamp(1rem,3vw,1.25rem)] text-[#873B5C] leading-snug">
                ACESSO EXCLUSIVO A MEMBROS COM ASSINATURA ACTIVA
              </h2>
              <p className="text-xs sm:text-[13px] text-[#493A3D]/85 max-w-2xl leading-relaxed">
                {user?.subscription_status === 'payment_review'
                  ? 'O teu pagamento encontra-se em análise pela administração. Receberás notificação assim que for validado.'
                  : user?.subscription_status === 'pending_request'
                  ? 'O teu pedido está pendente. Conclui o envio do comprovativo para análise administrativa.'
                  : user?.subscription_status === 'expired' || isExpired
                  ? 'A tua assinatura expirou. Renova o plano para recuperar o acesso imediato às aulas e ferramentas.'
                  : user?.subscription_status === 'suspended'
                  ? 'O teu acesso foi suspenso pela administração. Contacta o suporte para mais informações.'
                  : 'O acesso às videoaulas, materiais adicionais do Google Drive, receitas digitais e ferramentas de negócio requer assinatura validada.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 shrink-0">
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="min-h-[42px] px-4 sm:px-5 py-2 border border-[#D96B91] text-[#873B5C] text-xs font-semibold rounded-xl hover:bg-[#F6DCE4]/50 cursor-pointer whitespace-nowrap text-center"
                >
                  Criar Conta de Membro
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('checkout')}
                className="min-h-[42px] px-4 sm:px-5 py-2 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl hover:opacity-95 cursor-pointer whitespace-nowrap shadow-xs text-center"
              >
                {user?.subscription_status === 'payment_review' ? 'Ver Estado do Pedido' : 'Pedir Assinatura'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Responsive 2-Column Mobile / Flexible Multi-Device Module Grids */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-8 mt-8 sm:mt-10 space-y-8 sm:space-y-12">
        {inProgressModules.length > 0 && (
          <ModuleGridSection
            title="Continua a tua jornada"
            subtitle="Retoma os módulos em progresso"
            modules={inProgressModules}
            hasPremium={Boolean(hasPremium)}
            onOpenLesson={onOpenLesson}
          />
        )}

        {CAROUSEL_ROWS.map((rowTitle) => {
          const mods = allModules.filter((m) => m.carousel_group === rowTitle);
          if (mods.length === 0) return null;
          return (
            <ModuleGridSection
              key={rowTitle}
              title={rowTitle}
              modules={mods}
              hasPremium={Boolean(hasPremium)}
              onOpenLesson={onOpenLesson}
            />
          );
        })}

        {favoriteLessons.length > 0 && (
          <section className="space-y-3 sm:space-y-4">
            <div className="border-l-[3px] border-[#D96B91] pl-2.5 sm:pl-3">
              <h2 className="font-display text-[clamp(1rem,3vw,1.35rem)] text-[#873B5C] leading-tight">
                As tuas aulas favoritas
              </h2>
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70 mt-0.5">Guardadas para consulta rápida</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {favoriteLessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenLesson(lesson.id)}
                  className="text-left bg-[#FFFFFF] border border-[#E8B7C5] rounded-xl p-2.5 sm:p-3.5 hover:border-[#D96B91] transition-colors cursor-pointer group space-y-1 sm:space-y-1.5 shadow-xs min-w-0"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#D96B91] font-semibold">
                    <span className="truncate">{lesson.phase_code}</span>
                    <Heart className="w-3.5 h-3.5 fill-[#D96B91] text-[#D96B91] shrink-0" />
                  </div>
                  <h3 className="font-display text-[clamp(0.8rem,2.4vw,0.975rem)] text-[#5B403A] group-hover:text-[#873B5C] line-clamp-2 leading-snug">
                    {lesson.title}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#493A3D]/75 line-clamp-2">{lesson.module_title}</p>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

interface ModuleGridSectionProps {
  title: string;
  subtitle?: string;
  modules: Array<ModuleItem & { phase_code: string }>;
  hasPremium: boolean;
  onOpenLesson: (lessonId: number) => void;
}

const ModuleGridSection: React.FC<ModuleGridSectionProps> = ({
  title,
  subtitle,
  modules,
  hasPremium,
  onOpenLesson,
}) => {
  return (
    <section className="space-y-3 sm:space-y-4">
      <div className="flex items-end justify-between gap-3 border-b border-[#E8B7C5]/45 pb-2">
        <div className="min-w-0 border-l-[3px] border-[#D96B91] pl-2.5 sm:pl-3">
          <h2 className="font-display text-[clamp(1rem,3vw,1.35rem)] text-[#873B5C] leading-tight">
            {title}
          </h2>
          {subtitle && <p className="text-[10px] sm:text-xs text-[#493A3D]/70 mt-0.5">{subtitle}</p>}
        </div>
        <span className="text-[10px] sm:text-xs font-semibold text-[#D96B91] shrink-0 tabular-nums">
          {modules.length} {modules.length === 1 ? 'módulo' : 'módulos'}
        </span>
      </div>

      {/* 2 Columns on Mobile -> 3 on Tablet -> 4 on Desktop */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
        {modules.map((mod) => {
          const nextLesson = mod.lessons.find((l) => !l.completed) || mod.lessons[0];
          const statusLabel = !hasPremium
            ? 'Premium'
            : mod.progress_percent === 100
            ? 'Concluído'
            : mod.completed_count > 0
            ? 'Em curso'
            : 'Disponível';

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => nextLesson && onOpenLesson(nextLesson.id)}
              className="w-full min-w-0 text-left bg-[#FFFFFF] border border-[#E8B7C5]/80 rounded-xl sm:rounded-2xl overflow-hidden hover:border-[#D96B91] transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer group flex flex-col justify-between shadow-xs"
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6DCE4]/30">
                  <ResilientImage
                    src={mod.cover_image}
                    alt={mod.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#3D1B2B]/75 via-transparent to-transparent" />
                  <div className="absolute bottom-2 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1.5 text-[10px] sm:text-xs text-white">
                    <span className="font-medium truncate">
                      {mod.phase_code} · {mod.lesson_count} aulas
                    </span>
                    {!hasPremium ? (
                      <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F6DCE4] shrink-0" />
                    ) : mod.progress_percent === 100 ? (
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D6B77A] shrink-0" />
                    ) : (
                      <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white shrink-0" />
                    )}
                  </div>
                </div>

                <div className="p-2.5 sm:p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#D96B91] font-semibold">
                    <span className="truncate">{statusLabel}</span>
                    <span className="tabular-nums shrink-0">{mod.progress_percent}%</span>
                  </div>
                  <h3 className="font-display text-[clamp(0.8rem,2.4vw,0.975rem)] text-[#5B403A] group-hover:text-[#873B5C] line-clamp-2 leading-snug">
                    {mod.title}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#493A3D]/75 line-clamp-2 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>

              <div className="px-2.5 pb-2.5 sm:px-4 sm:pb-4">
                <div className="w-full h-1.5 bg-[#F6DCE4] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#D96B91] to-[#873B5C] transition-all duration-300"
                    style={{ width: `${mod.progress_percent}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
