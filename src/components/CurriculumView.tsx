import React, { useState } from 'react';
import { CheckCircle2, Clock, Lock, Play } from 'lucide-react';
import type { PhaseItem, User } from '../types';
import { ResilientImage } from './ResilientImage';

interface CurriculumViewProps {
  phases: PhaseItem[];
  user: User | null;
  onOpenLesson: (lessonId: number) => void;
  onGoCheckout: () => void;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  phases,
  user,
  onOpenLesson,
  onGoCheckout,
}) => {
  const [selectedCode, setSelectedCode] = useState('all');

  const visiblePhases = selectedCode === 'all' ? phases : phases.filter((p) => p.code === selectedCode);
  const isExpired =
    Boolean(user?.subscription_expires_at) &&
    new Date(user!.subscription_expires_at!).getTime() < Date.now();
  const hasFullAccess =
    user &&
    (user.role === 'admin' ||
      (user.subscription_status === 'active' && user.status === 'active' && !isExpired));

  return (
    <div className="max-w-[1380px] mx-auto px-3 sm:px-8 py-7 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E8B7C5]/60 pb-5">
        <div className="space-y-1 min-w-0 border-l-[3px] border-[#D96B91] pl-3 sm:pl-4">
          <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">PERCURSO PROGRESSIVO DA ACADEMIA</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
            FORMAÇÃO COMPLETA — DA PRODUÇÃO À VENDA
          </h1>
          <p className="text-xs sm:text-[13px] text-[#493A3D]/80 max-w-2xl leading-relaxed">
            Cada fase prepara-te para a seguinte: domina receitas comerciais, estrutura o teu negócio, calcula preços
            com lucro, divulga nas redes e converte interessados pelo WhatsApp.
          </p>
        </div>

        {!hasFullAccess && (
          <button
            type="button"
            onClick={onGoCheckout}
            className="min-h-[42px] sm:min-h-[44px] px-5 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl hover:opacity-95 cursor-pointer whitespace-nowrap self-start lg:self-auto shadow-xs"
          >
            Solicitar Assinatura Premium
          </button>
        )}
      </div>

      {/* Interactive Filter Controls */}
      <div className="flex items-center gap-1.5 overflow-x-auto carousel-track pb-1">
        <button
          type="button"
          onClick={() => setSelectedCode('all')}
          className={`px-3 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCode === 'all'
              ? 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white'
              : 'bg-[#FFFFFF] border border-[#E8B7C5]/70 text-[#493A3D] hover:bg-[#F6DCE4]/40'
          }`}
        >
          Todas as Fases ({phases.length})
        </button>
        {phases.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedCode(p.code)}
            className={`px-3 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCode === p.code
                ? 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white'
                : 'bg-[#FFFFFF] border border-[#E8B7C5]/70 text-[#493A3D] hover:bg-[#F6DCE4]/40'
            }`}
          >
            {p.code}: {p.title}
          </button>
        ))}
      </div>

      {/* Phases & 2-Column Mobile Modules Grid */}
      <div className="space-y-9 sm:space-y-12">
        {visiblePhases.map((phase) => (
          <section key={phase.id} className="space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8B7C5]/40 pb-2.5">
              <div className="min-w-0 border-l-[3px] border-[#D96B91] pl-2.5 sm:pl-3">
                <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">
                  {phase.code} · {phase.subtitle}
                </p>
                <h2 className="font-display text-[clamp(1.05rem,3vw,1.4rem)] text-[#873B5C] leading-snug">
                  {phase.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-[#493A3D]/80 mt-0.5 max-w-3xl leading-relaxed">
                  {phase.description}
                </p>
              </div>
              <div className="text-[11px] sm:text-xs text-[#873B5C] font-semibold tabular-nums shrink-0">
                {phase.completed_count}/{phase.lesson_count} aulas · {phase.progress_percent}%
              </div>
            </div>

            {/* Strictly 2 columns on mobile, flexible on larger devices */}
            <div className="grid grid-cols-2 lg:grid-cols-2 gap-3 sm:gap-6">
              {phase.modules.map((mod) => (
                <div
                  key={mod.id}
                  className="bg-[#FFFFFF] border border-[#E8B7C5]/80 rounded-xl sm:rounded-2xl overflow-hidden flex flex-col shadow-xs min-w-0"
                >
                  <div className="flex flex-col md:flex-row gap-2.5 sm:gap-4 p-2.5 sm:p-5 border-b border-[#E8B7C5]/40 bg-[#FFF9F4]/70">
                    <div className="w-full md:w-32 aspect-[4/3] rounded-lg sm:rounded-xl overflow-hidden shrink-0">
                      <ResilientImage
                        src={mod.cover_image}
                        alt={mod.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 space-y-1 sm:space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs text-[#D96B91] font-semibold tabular-nums">
                        <span className="truncate">{mod.lesson_count} aulas</span>
                        <span className="shrink-0">{mod.progress_percent}%</span>
                      </div>
                      <h3 className="font-display text-[clamp(0.8rem,2.4vw,0.975rem)] text-[#5B403A] leading-snug line-clamp-2">
                        {mod.title}
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-[#493A3D]/80 leading-relaxed line-clamp-2">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[#E8B7C5]/30 max-h-[280px] sm:max-h-[340px] overflow-y-auto">
                    {mod.lessons.map((lesson, idx) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => onOpenLesson(lesson.id)}
                        className="w-full px-2.5 sm:px-5 py-2 sm:py-3 text-left flex items-center justify-between gap-2 hover:bg-[#FFF9F4] transition-colors cursor-pointer min-w-0"
                      >
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <span className="text-[10px] sm:text-xs font-mono text-[#D96B91] tabular-nums w-4 sm:w-5 shrink-0 font-semibold">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] sm:text-sm font-medium text-[#493A3D] truncate">
                              {lesson.title}
                            </p>
                            <p className="text-[10px] sm:text-xs text-[#493A3D]/60 flex items-center gap-1.5 tabular-nums truncate">
                              <span className="inline-flex items-center gap-1 shrink-0">
                                <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> {lesson.duration_minutes}m
                              </span>
                              {!hasFullAccess && (
                                <span className="hidden sm:inline text-[#873B5C]">· Exclusivo assinantes</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {lesson.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D96B91]" />
                          ) : hasFullAccess ? (
                            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#873B5C]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#873B5C]/45" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
