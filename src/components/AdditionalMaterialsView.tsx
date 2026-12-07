import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, FolderOpen, Lock, Search, Eye, X } from 'lucide-react';
import { apiFetch } from '../api';
import {
  SUBSCRIPTION_STATE_LABELS,
  type AdditionalMaterial,
  type PhaseItem,
  type User,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface AdditionalMaterialsViewProps {
  user: User | null;
  phases: PhaseItem[];
  onGoCheckout: () => void;
  onOpenAuth: () => void;
}

function toGdrivePreviewUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch) return `https://drive.google.com/embeddedfolderview?id=${folderMatch[1]}#list`;
    const idParam = parsed.searchParams.get('id');
    if (idParam) return `https://drive.google.com/file/d/${idParam}/preview`;
  } catch {
    // Fallback
  }
  return url;
}

export const AdditionalMaterialsView: React.FC<AdditionalMaterialsViewProps> = ({
  user,
  phases,
  onGoCheckout,
  onOpenAuth,
}) => {
  const [materials, setMaterials] = useState<AdditionalMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewItem, setPreviewItem] = useState<AdditionalMaterial | null>(null);

  const isExpired =
    Boolean(user?.subscription_expires_at) &&
    new Date(user!.subscription_expires_at!).getTime() < Date.now();
  const hasPremium =
    user &&
    (user.role === 'admin' ||
      (user.subscription_status === 'active' && user.status === 'active' && !isExpired));

  useEffect(() => {
    if (!hasPremium) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setAccessDeniedMsg(null);
    apiFetch<AdditionalMaterial[]>('/api/materials')
      .then((rows) => setMaterials(rows))
      .catch((err) => {
        setAccessDeniedMsg(err.message || 'Acesso restrito a membros com assinatura activa.');
      })
      .finally(() => setLoading(false));
  }, [user?.id, user?.subscription_status, hasPremium]);

  if (!user || !hasPremium || accessDeniedMsg) {
    const stateText = user
      ? SUBSCRIPTION_STATE_LABELS[isExpired && user.subscription_status === 'active' ? 'expired' : user.subscription_status]
      : 'Visitante sem sessão iniciada';

    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F6DCE4]/70 border border-[#E8B7C5] flex items-center justify-center text-[#873B5C]">
          <Lock className="w-7 h-7" />
        </div>
        <p className="text-[11px] font-semibold text-[#D96B91] tracking-wider uppercase">{stateText}</p>
        <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
          MATERIAIS ADICIONAIS
        </h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">
          {accessDeniedMsg ||
            'Esta biblioteca reúne PDFs, e-books, fichas técnicas, tabelas de custos, guias de vendas e modelos editáveis alojados no Google Drive. Disponível exclusivamente para membros com assinatura activa.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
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

  const categories = ['Todas', ...Array.from(new Set(materials.map((m) => m.category).filter(Boolean)))];
  const filtered = materials.filter((m) => {
    if (selectedCategory !== 'Todas' && m.category !== selectedCategory) return false;
    if (selectedPhaseId !== 'all' && String(m.phase_id || '') !== selectedPhaseId) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchDesc = (m.description || '').toLowerCase().includes(q);
      const matchCat = (m.category || '').toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchCat) return false;
    }
    return true;
  });

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="border-b border-[#E8B7C5]/60 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 border-l-[3px] border-[#D96B91] pl-3 sm:pl-4 min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">BIBLIOTECA COMPLEMENTAR NO GOOGLE DRIVE</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
            MATERIAIS ADICIONAIS
          </h1>
          <p className="text-xs sm:text-[13px] text-[#493A3D]/80 max-w-2xl leading-relaxed">
            Documentos complementares, e-books, fichas técnicas, tabelas de custos, guias de vendas e modelos práticos
            organizados por categoria e fase de formação.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#873B5C]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar material..."
              className="pl-9 pr-3.5 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-[#FFFFFF] min-w-[210px]"
            />
          </div>

          <select
            value={selectedPhaseId}
            onChange={(e) => setSelectedPhaseId(e.target.value)}
            className="px-3.5 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-[#FFFFFF] text-[#5B403A]"
          >
            <option value="all">Todas as Fases / Formações</option>
            {phases.map((ph) => (
              <option key={ph.id} value={String(ph.id)}>
                {ph.code} — {ph.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto carousel-track pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === cat
                ? 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white'
                : 'bg-[#FFFFFF] border border-[#E8B7C5]/70 text-[#493A3D] hover:bg-[#F6DCE4]/40'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 sm:h-64 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-10 sm:p-12 text-center space-y-2">
          <FolderOpen className="w-8 h-8 mx-auto text-[#D96B91]" />
          <p className="font-display text-xl text-[#873B5C]">NENHUM MATERIAL ENCONTRADO</p>
          <p className="text-xs text-[#493A3D]/75">
            Ajusta os filtros acima ou aguarda a publicação de novos materiais pela administração.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl sm:rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs hover:border-[#D96B91] transition-colors min-w-0"
            >
              <div>
                {item.cover_image ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF9F4]">
                    <ResilientImage
                      src={item.cover_image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-16 sm:h-24 bg-gradient-to-r from-[#873B5C] via-[#A94C73] to-[#D96B91] px-3 sm:px-5 flex items-center justify-between gap-2 text-white">
                    <span className="text-[10px] sm:text-xs font-semibold tracking-wider uppercase text-[#F6DCE4] truncate">
                      {item.category || 'Material'}
                    </span>
                    <FileText className="w-4 h-4 sm:w-6 sm:h-6 text-[#D6B77A] shrink-0" />
                  </div>
                )}

                <div className="p-2.5 sm:p-5 space-y-1.5 sm:space-y-2.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1 sm:gap-2 text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">
                    <span className="truncate">{item.category}</span>
                    {item.phase_code && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.phase_code}</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display text-[clamp(0.8rem,2.4vw,0.975rem)] text-[#5B403A] leading-snug line-clamp-2">
                    {item.title}
                  </h2>
                  {item.description && (
                    <p className="text-[10px] sm:text-[11px] text-[#493A3D]/80 leading-relaxed line-clamp-2 sm:line-clamp-3">
                      {item.description}
                    </p>
                  )}
                  {item.lesson_title && (
                    <p className="hidden sm:block text-[11px] text-[#873B5C] bg-[#FFF9F4] border border-[#E8B7C5]/60 rounded-lg px-2.5 py-1.5 truncate">
                      Aula: <strong>{item.lesson_title}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="px-2.5 pb-2.5 pt-2 sm:px-5 sm:pb-5 sm:pt-3 border-t border-[#E8B7C5]/35 flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-2">
                <a
                  href={item.gdrive_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 hover:opacity-95 text-center"
                >
                  <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">Abrir Drive</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 border border-[#E8B7C5] text-[#873B5C] text-[11px] sm:text-xs font-semibold rounded-xl hover:bg-[#FFF9F4] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span>Pré-ver</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Embedded Preview Modal for Google Drive */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D1B2B]/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl bg-[#FFFFFF] rounded-2xl border border-[#E8B7C5] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] text-[#F6DCE4]">{previewItem.category}</p>
                <h3 className="font-display text-base truncate">{previewItem.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewItem.gdrive_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Abrir no Drive
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                  aria-label="Fechar pré-visualização"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-[#FFF9F4] relative">
              <iframe
                src={toGdrivePreviewUrl(previewItem.gdrive_url)}
                title={previewItem.title}
                className="w-full h-full border-0"
                allow="autoplay"
              />
            </div>
            <div className="px-5 py-3 bg-[#FFF9F4] border-t border-[#E8B7C5]/50 text-[11px] text-[#493A3D]/80 flex flex-wrap items-center justify-between gap-2">
              <span>Se o Google Drive solicitar permissão ou não carregar no leitor, clica em "Abrir no Drive".</span>
              <a
                href={previewItem.gdrive_url}
                target="_blank"
                rel="noreferrer"
                className="text-[#873B5C] font-semibold underline"
              >
                Abrir ligação directa
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
