import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Lock,
  Play,
  BookOpen,
  ClipboardCheck,
  MessageSquare,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Youtube,
} from 'lucide-react';
import { apiFetch } from '../api';
import { SUBSCRIPTION_STATE_LABELS, type LessonDetail, type User } from '../types';

interface LessonPlayerProps {
  lessonId: number;
  user: User | null;
  onBack: () => void;
  onOpenLesson: (id: number) => void;
  onProgressChanged: () => void;
  onGoCheckout: () => void;
  onOpenAuth: () => void;
}

function toYoutubeEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (
        parsed.pathname.startsWith('/embed/') ||
        parsed.pathname.startsWith('/shorts/') ||
        parsed.pathname.startsWith('/live/')
      ) {
        videoId = parsed.pathname.split('/')[2] || null;
      } else {
        videoId = parsed.searchParams.get('v');
      }
    }
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;
    }
  } catch {
    return null;
  }
  return null;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lessonId,
  user,
  onBack,
  onOpenLesson,
  onProgressChanged,
  onGoCheckout,
  onOpenAuth,
}) => {
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [lockedInfo, setLockedInfo] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'steps' | 'examples' | 'exercise'>('overview');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [playingInteractive, setPlayingInteractive] = useState(false);

  useEffect(() => {
    let active = true;
    const isInitialLoad = !lesson;
    if (isInitialLoad) {
      setLoading(true);
    } else {
      setSwitching(true);
    }
    setLockedInfo(null);
    setPlayingInteractive(false);
    setActiveTab('overview');

    apiFetch<LessonDetail>(`/api/lessons/${lessonId}`)
      .then((data) => {
        if (!active) return;
        setLesson(data);
      })
      .catch((err) => {
        if (!active) return;
        setLockedInfo(err.message || 'Acesso restrito a membros com assinatura activa.');
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setSwitching(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId, user?.id, user?.subscription_status]);

  const handleToggleComplete = async () => {
    if (!lesson || !user) return;
    const nextState = !lesson.completed;
    try {
      await apiFetch(`/api/lessons/${lesson.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed: nextState }),
      });
      setLesson((prev) =>
        prev
          ? {
              ...prev,
              completed: nextState,
              module_lessons: prev.module_lessons?.map((ml) =>
                ml.id === prev.id ? { ...ml, completed: nextState } : ml
              ),
            }
          : prev
      );
      onProgressChanged();
    } catch (err: any) {
      if (err.status === 403) onGoCheckout();
    }
  };

  const handleToggleFavorite = async () => {
    if (!lesson) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    const res = await apiFetch<{ is_favorite: boolean }>('/api/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ item_type: 'lesson', item_id: lesson.id }),
    });
    setLesson({ ...lesson, is_favorite: res.is_favorite });
    onProgressChanged();
  };

  const handleCopy = (idx: number, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  if (loading && !lesson) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-12 space-y-6">
        <div className="h-8 w-48 bg-[#F6DCE4]/40 rounded-lg animate-pulse" />
        <div className="aspect-video w-full bg-[#F6DCE4]/40 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (lockedInfo) {
    const isExpired =
      Boolean(user?.subscription_expires_at) &&
      new Date(user!.subscription_expires_at!).getTime() < Date.now();
    const stateLabel = user
      ? SUBSCRIPTION_STATE_LABELS[isExpired && user.subscription_status === 'active' ? 'expired' : user.subscription_status]
      : 'Visitante sem sessão';

    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F6DCE4]/70 border border-[#E8B7C5] flex items-center justify-center text-[#873B5C]">
          <Lock className="w-7 h-7" />
        </div>
        <p className="text-[11px] font-semibold text-[#D96B91] tracking-wider uppercase">{stateLabel}</p>
        <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
          CONTEÚDO EXCLUSIVO PARA MEMBROS PREMIUM
        </h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">{lockedInfo}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 py-2.5 border border-[#E8B7C5] text-[#873B5C] text-xs font-semibold rounded-xl cursor-pointer"
          >
            Voltar à Formação
          </button>
          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Entrar ou Criar Conta
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoCheckout}
              className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Solicitar ou Gerir Assinatura
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!lesson) return null;

  const isCommercial = lesson.lesson_type === 'commercial';
  const youtubeEmbedUrl = toYoutubeEmbedUrl(lesson.video_url || '');
  const hasYoutubeVideo = Boolean(youtubeEmbedUrl) && (lesson.video_source === 'youtube' || lesson.video_source === 'none');
  const hasUploadVideo = lesson.video_source === 'upload' && Boolean(lesson.video_file_url);
  const hasGdriveVideo = lesson.video_source === 'gdrive' && Boolean(lesson.video_url);
  const hasLegacyExternalVideo =
    !hasYoutubeVideo &&
    !hasUploadVideo &&
    !hasGdriveVideo &&
    Boolean(lesson.video_url) &&
    lesson.video_url.startsWith('http');

  const moduleLessons = lesson.module_lessons || [];
  const currentModuleIdx = moduleLessons.findIndex((m) => m.id === lesson.id);
  const prevIsOtherModule = Boolean(lesson.prev_lesson && lesson.prev_lesson.module_id !== lesson.module_id);
  const nextIsOtherModule = Boolean(lesson.next_lesson && lesson.next_lesson.module_id !== lesson.module_id);

  return (
    <div className="pb-12">
      {/* STICKY / FIXED PLAYER DOCK — Stays fixed below top navbar while reading lesson content */}
      <div className="sticky top-14 sm:top-16 z-30 bg-[#FFF9F4]/98 backdrop-blur-md border-b border-[#E8B7C5]/75 shadow-sm">
        <div className="max-w-[1100px] mx-auto px-3 sm:px-8 py-2.5 sm:py-3.5 space-y-2.5">
          {/* Top Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#873B5C] hover:text-[#D96B91] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Voltar à Formação</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {switching && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#873B5C] font-medium px-2 py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">A carregar aula...</span>
                </span>
              )}

              <button
                type="button"
                onClick={handleToggleFavorite}
                className={`min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded-xl border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  lesson.is_favorite
                    ? 'bg-[#F6DCE4]/60 border-[#D96B91] text-[#873B5C]'
                    : 'bg-[#FFFFFF] border-[#E8B7C5] text-[#493A3D] hover:bg-[#FFF9F4]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 shrink-0 ${lesson.is_favorite ? 'fill-[#D96B91] text-[#D96B91]' : ''}`} />
                <span className="hidden sm:inline">{lesson.is_favorite ? 'Favorita' : 'Favoritar'}</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={handleToggleComplete}
                  className={`min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                    lesson.completed
                      ? 'bg-[#D96B91] text-white'
                      : 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white hover:opacity-95'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{lesson.completed ? 'Concluída' : 'Marcar Concluída'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Fixed Embedded YouTube / Video Player Stage */}
          <div className="w-full max-w-[820px] mx-auto">
            <div className="bg-[#2B1520] rounded-xl sm:rounded-2xl overflow-hidden border border-[#E8B7C5]/70 aspect-video max-h-[36vh] sm:max-h-[45vh] lg:max-h-[48vh] w-full relative flex items-center justify-center shadow-md">
              {hasYoutubeVideo && youtubeEmbedUrl ? (
                <iframe
                  key={`yt-${lesson.id}-${youtubeEmbedUrl}`}
                  src={youtubeEmbedUrl}
                  title={lesson.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : hasUploadVideo ? (
                <video
                  key={`vid-${lesson.id}-${lesson.video_file_url}`}
                  src={lesson.video_file_url}
                  controls
                  controlsList="nodownload"
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : hasGdriveVideo ? (
                <iframe
                  key={`gd-${lesson.id}-${lesson.video_url}`}
                  src={lesson.video_url}
                  title={lesson.title}
                  className="w-full h-full border-0"
                  allow="autoplay"
                  allowFullScreen
                />
              ) : hasLegacyExternalVideo ? (
                <video
                  key={`ext-${lesson.id}`}
                  src={lesson.video_url}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : playingInteractive ? (
                <div className="w-full h-full p-4 sm:p-7 flex flex-col justify-between bg-gradient-to-br from-[#5B403A] via-[#873B5C] to-[#3D1B2B] text-white overflow-y-auto">
                  <div className="flex items-center justify-between text-[11px] text-[#F6DCE4] gap-2">
                    <span className="truncate">
                      {lesson.phase_code} · {lesson.module_title}
                    </span>
                    <span className="tabular-nums shrink-0">{lesson.duration_minutes} min</span>
                  </div>
                  <div className="max-w-2xl space-y-2.5 my-auto py-2">
                    <h2 className="font-display text-[clamp(0.95rem,3vw,1.35rem)] text-white leading-tight">
                      {lesson.title}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-[#FFF9F4]/90 leading-relaxed line-clamp-3">
                      {lesson.demonstration}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {lesson.steps.slice(0, 4).map((st, idx) => (
                        <div key={idx} className="bg-white/10 rounded-lg p-2 text-[11px] text-[#FFF9F4]">
                          <span className="text-[#D6B77A] font-semibold">Passo {idx + 1}: </span>
                          {st}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#E8B7C5]">
                    <span>Guia interactivo da aula em curso</span>
                    <button
                      type="button"
                      onClick={() => setPlayingInteractive(false)}
                      className="underline cursor-pointer"
                    >
                      Pausar apresentação
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center px-4 sm:px-6 space-y-2.5 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] tracking-wider text-[#D6B77A] font-semibold">
                    <Youtube className="w-3.5 h-3.5 text-[#D96B91]" />
                    <span>
                      {lesson.phase_code} · {lesson.module_title}
                    </span>
                  </div>
                  <h2 className="font-display text-[clamp(1rem,3vw,1.35rem)] text-white leading-tight line-clamp-2">
                    {lesson.title}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#F6DCE4]/90 line-clamp-2">{lesson.description}</p>
                  <button
                    type="button"
                    onClick={() => setPlayingInteractive(true)}
                    className="min-h-[38px] px-4 sm:px-5 py-2 bg-gradient-to-r from-[#D96B91] to-[#E8B7C5] text-[#3D1B2B] text-[11px] sm:text-xs font-bold rounded-xl hover:opacity-95 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Iniciar Apresentação ({lesson.duration_minutes} min)</span>
                  </button>
                </div>
              )}
            </div>

            {hasGdriveVideo && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E8B7C5] text-[11px] text-[#5B403A]">
                <span className="inline-flex items-center gap-1.5">
                  {!lesson.gdrive_embed_verified && <AlertTriangle className="w-3.5 h-3.5 text-[#D96B91]" />}
                  Vídeo no Google Drive:
                </span>
                <a
                  href={lesson.video_url.replace('/preview', '/view')}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#873B5C] font-semibold underline inline-flex items-center gap-1"
                >
                  <span>Abrir ligação directa</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {/* Fixed Lesson Transport Controls: Recuar / Avançar (Cross-Module & Cross-Phase inside Player) */}
            <div className="mt-2.5 flex items-center justify-between gap-2 bg-[#FFFFFF] border border-[#E8B7C5]/80 rounded-xl px-2 sm:px-3 py-1.5 shadow-xs">
              <button
                type="button"
                disabled={!lesson.prev_lesson || switching}
                onClick={() => lesson.prev_lesson && onOpenLesson(lesson.prev_lesson.id)}
                className="min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-lg border border-[#E8B7C5] bg-[#FFF9F4] text-[#873B5C] hover:bg-[#F6DCE4]/45 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>{prevIsOtherModule ? 'Módulo Anterior' : 'Recuar Aula'}</span>
              </button>

              <div className="min-w-0 text-center px-1">
                <p className="text-[10px] sm:text-[11px] font-semibold text-[#873B5C] truncate">
                  {lesson.module_title}
                </p>
                {moduleLessons.length > 0 && (
                  <p className="text-[10px] text-[#493A3D]/70 tabular-nums">
                    Aula {currentModuleIdx + 1} de {moduleLessons.length}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!lesson.next_lesson || switching}
                onClick={() => lesson.next_lesson && onOpenLesson(lesson.next_lesson.id)}
                className="min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>{nextIsOtherModule ? 'Próximo Módulo' : 'Avançar Aula'}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Lesson Workspace Below Fixed Player */}
      <div className="max-w-[1100px] mx-auto px-3 sm:px-8 pt-6 space-y-6">
        {/* Lesson Title & Metadata */}
        <div className="space-y-1.5 border-l-[3px] border-[#D96B91] pl-3 sm:pl-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D96B91] font-semibold">
            <span>
              {lesson.phase_code} — {lesson.phase_title}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lesson.module_title}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{lesson.duration_minutes} minutos</span>
          </div>
          <h1 className="font-display text-[clamp(1.15rem,3.5vw,1.65rem)] leading-tight text-[#873B5C]">
            {lesson.title}
          </h1>
          <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">{lesson.description}</p>
        </div>

        {/* Module Playlist Strip — Jump to any lesson in the module directly inside the player */}
        {moduleLessons.length > 1 && (
          <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl p-3 sm:p-4 space-y-2 shadow-xs">
            <p className="text-[11px] font-semibold text-[#873B5C]">
              AULAS DESTE MÓDULO ({moduleLessons.length})
            </p>
            <div className="flex items-center gap-2 overflow-x-auto carousel-track pb-1">
              {moduleLessons.map((ml, i) => {
                const isCurrent = ml.id === lesson.id;
                return (
                  <button
                    key={ml.id}
                    type="button"
                    onClick={() => !isCurrent && onOpenLesson(ml.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#873B5C] text-white border-[#873B5C] font-semibold'
                        : 'bg-[#FFF9F4] text-[#493A3D] border-[#E8B7C5]/70 hover:border-[#D96B91]'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">{String(i + 1).padStart(2, '0')}</span>
                    <span className="max-w-[180px] truncate">{ml.title}</span>
                    {ml.completed && (
                      <CheckCircle2 className={`w-3 h-3 shrink-0 ${isCurrent ? 'text-[#D6B77A]' : 'text-[#D96B91]'}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Lesson Tabs tailored by lesson type */}
        <div className="flex items-center gap-1.5 overflow-x-auto carousel-track border-b border-[#E8B7C5]/50 pb-3">
          {[
            { id: 'overview', label: 'Explicação e Objectivos', icon: BookOpen },
            {
              id: 'steps',
              label: lesson.lesson_type === 'production' ? 'Ingredientes e Passo a Passo' : 'Plano de Execução',
              icon: ClipboardCheck,
            },
            {
              id: 'examples',
              label: isCommercial ? 'Modelos de Mensagens e Vendas' : 'Exemplos Comerciais',
              icon: MessageSquare,
            },
            {
              id: 'exercise',
              label: `Exercício e Materiais (${(lesson.resources?.length || 0) + (lesson.additional_materials?.length || 0)})`,
              icon: Download,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white'
                    : 'bg-[#FFFFFF] border border-[#E8B7C5]/70 text-[#493A3D] hover:bg-[#F6DCE4]/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-4 sm:p-7 space-y-6 shadow-xs">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              <div className="lg:col-span-2 space-y-5">
                <div>
                  <h2 className="font-display text-base sm:text-lg text-[#873B5C] mb-2">Explicação da Formadora</h2>
                  <p className="text-xs sm:text-[13px] text-[#493A3D] leading-relaxed">{lesson.explanation}</p>
                </div>
                <div className="pt-4 border-t border-[#E8B7C5]/35">
                  <h3 className="font-display text-sm sm:text-base text-[#873B5C] mb-2">Demonstração Prática</h3>
                  <p className="text-xs sm:text-[13px] text-[#493A3D]/90 leading-relaxed">{lesson.demonstration}</p>
                </div>
              </div>

              <div className="bg-[#FFF9F4] rounded-xl p-4 sm:p-5 border border-[#E8B7C5]/60 space-y-3 h-fit">
                <h3 className="font-display text-sm sm:text-base text-[#873B5C]">Objectivos da Aula</h3>
                <ul className="space-y-2 text-xs sm:text-[13px] text-[#493A3D]">
                  {lesson.objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#D96B91] shrink-0 mt-0.5" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'steps' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              <div className="lg:col-span-2 space-y-4">
                <h2 className="font-display text-base sm:text-lg text-[#873B5C]">Passo a Passo Detalhado</h2>
                <ol className="space-y-2.5">
                  {lesson.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/50 text-xs sm:text-[13px] text-[#493A3D]"
                    >
                      <span className="font-mono text-xs font-semibold text-[#D96B91] mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="bg-[#FFF9F4] rounded-xl p-4 sm:p-5 border border-[#E8B7C5]/60 space-y-3 h-fit">
                <h3 className="font-display text-sm sm:text-base text-[#873B5C]">
                  {lesson.lesson_type === 'production' ? 'Materiais e Utensílios' : 'Recursos de Apoio'}
                </h3>
                <ul className="space-y-2 text-xs sm:text-[13px] text-[#493A3D]">
                  {lesson.materials.map((mat, idx) => (
                    <li key={idx} className="pb-2 border-b border-[#E8B7C5]/30 last:border-none last:pb-0">
                      {mat}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'examples' && (
            <div className="space-y-4">
              <h2 className="font-display text-base sm:text-lg text-[#873B5C]">
                {isCommercial ? 'Modelos de Mensagens e Conversas Prontas' : 'Exemplos de Aplicação Comercial'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lesson.examples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="p-4 sm:p-5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/60 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#D96B91]">{ex.label}</p>
                      <p className="text-xs sm:text-[13px] text-[#493A3D] leading-relaxed">{ex.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(idx, ex.content)}
                      className="self-start px-3.5 py-1.5 text-xs font-semibold text-[#873B5C] bg-[#FFFFFF] border border-[#E8B7C5] rounded-lg hover:bg-[#F6DCE4]/40 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedIdx === idx ? 'Copiado!' : 'Copiar texto'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'exercise' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              <div className="space-y-3">
                <h2 className="font-display text-base sm:text-lg text-[#873B5C]">Exercício Prático da Aula</h2>
                <p className="text-xs sm:text-[13px] text-[#493A3D] leading-relaxed bg-[#FFF9F4] p-4 rounded-xl border border-[#E8B7C5]/50">
                  {lesson.practical_exercise}
                </p>
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-base sm:text-lg text-[#873B5C]">
                  Materiais Descarregáveis e Google Drive
                </h2>
                <div className="space-y-2.5">
                  {lesson.resources.map((res) => (
                    <a
                      key={res.id}
                      href={res.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/60 hover:border-[#D96B91] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[#5B403A] break-words">{res.title}</p>
                        <p className="text-[11px] text-[#D96B91]">Ficha de apoio · {res.file_type}</p>
                      </div>
                      <Download className="w-4 h-4 text-[#873B5C] shrink-0" />
                    </a>
                  ))}

                  {lesson.additional_materials?.map((mat) => (
                    <a
                      key={`mat-${mat.id}`}
                      href={mat.gdrive_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[#F6DCE4]/35 border border-[#D96B91]/50 hover:border-[#873B5C] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[#873B5C] break-words">{mat.title}</p>
                        <p className="text-[11px] text-[#5B403A]/80">
                          Material Adicional ({mat.category}) · Google Drive
                        </p>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#873B5C] shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Cross-Module Navigation Cards */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {lesson.prev_lesson ? (
            <button
              type="button"
              onClick={() => onOpenLesson(lesson.prev_lesson!.id)}
              className="min-h-[48px] min-w-0 px-4 py-2.5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-xl text-left text-xs font-semibold text-[#873B5C] hover:bg-[#FFF9F4] inline-flex items-center gap-2.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-[#D96B91] font-semibold truncate">
                  {prevIsOtherModule
                    ? `Recuar p/ Módulo: ${lesson.prev_lesson.module_title}`
                    : 'Recuar para aula anterior'}
                </p>
                <p className="truncate text-[#5B403A]">{lesson.prev_lesson.title}</p>
              </div>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {lesson.next_lesson && (
            <button
              type="button"
              onClick={() => onOpenLesson(lesson.next_lesson!.id)}
              className="min-h-[48px] min-w-0 px-4 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] rounded-xl text-right sm:text-right text-xs font-semibold text-white hover:opacity-95 inline-flex items-center justify-end gap-2.5 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-[10px] text-[#F6DCE4] font-semibold truncate">
                  {nextIsOtherModule
                    ? `Avançar p/ Próximo Módulo: ${lesson.next_lesson.module_title}`
                    : 'Avançar para próxima aula'}
                </p>
                <p className="truncate">{lesson.next_lesson.title}</p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
