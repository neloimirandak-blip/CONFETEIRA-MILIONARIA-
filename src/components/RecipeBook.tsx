import React, { useEffect, useState } from 'react';
import { Heart, Printer, Clock, Users, Lock, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../api';
import { formatKz, SUBSCRIPTION_STATE_LABELS, type RecipeItem, type User } from '../types';
import { ResilientImage } from './ResilientImage';

interface RecipeBookProps {
  user: User | null;
  onGoCheckout: () => void;
  onOpenAuth: () => void;
}

export const RecipeBook: React.FC<RecipeBookProps> = ({ user, onGoCheckout, onOpenAuth }) => {
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [selected, setSelected] = useState<RecipeItem | null>(null);
  const [category, setCategory] = useState('Todas');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [loading, setLoading] = useState(true);

  const isExpired =
    Boolean(user?.subscription_expires_at) &&
    new Date(user!.subscription_expires_at!).getTime() < Date.now();
  const hasAccess =
    user &&
    (user.role === 'admin' ||
      (user.subscription_status === 'active' && user.status === 'active' && !isExpired));

  const loadRecipes = () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<RecipeItem[]>('/api/recipes')
      .then((data) => setRecipes(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRecipes();
  }, [user?.id, user?.subscription_status, hasAccess]);

  if (!user || !hasAccess) {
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
          LIVRO DIGITAL DE RECEITAS
        </h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">
          Biblioteca completa com fichas técnicas padronizadas, dicas de conservação, apresentação comercial e
          descarregamento em PDF para a tua cozinha. Exclusivo para membros com assinatura activa.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Entrar na Academia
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

  const toggleFavorite = async (recipe: RecipeItem) => {
    const res = await apiFetch<{ is_favorite: boolean }>('/api/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ item_type: 'recipe', item_id: recipe.id }),
    });
    setRecipes((prev) => prev.map((r) => (r.id === recipe.id ? { ...r, is_favorite: res.is_favorite } : r)));
    if (selected?.id === recipe.id) {
      setSelected({ ...selected, is_favorite: res.is_favorite });
    }
  };

  if (selected) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#873B5C] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar às Receitas</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleFavorite(selected)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold border border-[#E8B7C5] bg-[#FFFFFF] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${selected.is_favorite ? 'fill-[#D96B91] text-[#D96B91]' : ''}`} />
              <span>{selected.is_favorite ? 'Nos Favoritos' : 'Favoritar'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Guardar PDF / Imprimir</span>
            </button>
          </div>
        </div>

        <article className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl overflow-hidden shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 aspect-[4/3] md:aspect-auto">
              <ResilientImage
                src={selected.cover_image}
                alt={selected.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 space-y-3">
              <p className="text-[11px] font-semibold text-[#D96B91]">{selected.category}</p>
              <h1 className="font-display text-[clamp(1.15rem,3.4vw,1.6rem)] text-[#873B5C] leading-tight">
                {selected.title}
              </h1>
              <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">{selected.description}</p>
              <div className="pt-2 flex flex-wrap gap-4 text-xs text-[#5B403A] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#D96B91]" /> {selected.prep_time}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#D96B91]" /> {selected.yield_qty}
                </span>
                {selected.suggested_price_aoa > 0 && (
                  <span>Preço referência: {formatKz(selected.suggested_price_aoa)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 border-t border-[#E8B7C5]/45 grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <h2 className="font-display text-lg text-[#873B5C]">Ingredientes</h2>
              <ul className="space-y-2 text-sm text-[#493A3D]">
                {selected.ingredients.map((ing, idx) => (
                  <li key={idx} className="pb-2 border-b border-[#E8B7C5]/30 last:border-none">
                    {ing}
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-7 space-y-3">
              <h2 className="font-display text-lg text-[#873B5C]">Preparação Passo a Passo</h2>
              <ol className="space-y-3 text-sm text-[#493A3D]">
                {selected.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#D96B91] mt-1">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="p-6 sm:p-8 bg-[#FFF9F4] border-t border-[#E8B7C5]/45 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs sm:text-sm">
            <div>
              <h3 className="font-semibold text-[#873B5C] mb-1">Dicas Técnicas</h3>
              <p className="text-[#493A3D]/85">{selected.tips}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#873B5C] mb-1">Conservação e Validade</h3>
              <p className="text-[#493A3D]/85">{selected.conservation}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#873B5C] mb-1">Apresentação e Embalagem</h3>
              <p className="text-[#493A3D]/85">{selected.presentation}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#873B5C] mb-1">Sugestão Comercial</h3>
              <p className="text-[#493A3D]/85">{selected.commercial_suggestion}</p>
            </div>
          </div>
        </article>
      </div>
    );
  }

  const categories = ['Todas', ...Array.from(new Set(recipes.map((r) => r.category)))];
  const filtered = recipes.filter((r) => {
    if (onlyFavs && !r.is_favorite) return false;
    if (category !== 'Todas' && r.category !== category) return false;
    return true;
  });

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8B7C5]/60 pb-5">
        <div className="border-l-[3px] border-[#D96B91] pl-3 sm:pl-4 min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">BIBLIOTECA PADRONIZADA PARA VENDA</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
            LIVRO DIGITAL DE RECEITAS
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setOnlyFavs((v) => !v)}
          className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 cursor-pointer ${
            onlyFavs ? 'bg-[#F6DCE4]/60 border-[#D96B91] text-[#873B5C]' : 'bg-[#FFFFFF] border-[#E8B7C5]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${onlyFavs ? 'fill-[#D96B91] text-[#D96B91]' : ''}`} />
          <span>Só Favoritas</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto carousel-track">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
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
            <div key={n} className="h-56 sm:h-72 bg-[#FFFFFF] rounded-2xl animate-pulse border border-[#E8B7C5]/40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-10 sm:p-12 text-center text-xs sm:text-sm text-[#493A3D]/70">
          Nenhuma receita encontrada com este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl sm:rounded-2xl overflow-hidden flex flex-col hover:border-[#D96B91] transition-colors shadow-xs min-w-0"
            >
              <button
                type="button"
                onClick={() => setSelected(r)}
                className="aspect-[4/3] w-full overflow-hidden text-left cursor-pointer"
              >
                <ResilientImage src={r.cover_image} alt={r.title} className="w-full h-full object-cover" />
              </button>
              <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3">
                <div className="space-y-1 sm:space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs text-[#D96B91] font-semibold">
                    <span className="truncate">{r.category}</span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(r)}
                      aria-label="Favoritar receita"
                      className="p-1 cursor-pointer shrink-0"
                    >
                      <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${r.is_favorite ? 'fill-[#D96B91] text-[#D96B91]' : 'text-[#D96B91]'}`} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(r)}
                    className="text-left font-display text-[clamp(0.8rem,2.4vw,0.975rem)] text-[#5B403A] hover:text-[#873B5C] cursor-pointer line-clamp-2 leading-snug"
                  >
                    {r.title}
                  </button>
                  <p className="text-[10px] sm:text-[11px] text-[#493A3D]/80 line-clamp-2 leading-relaxed">{r.description}</p>
                </div>

                <div className="pt-2 sm:pt-3 border-t border-[#E8B7C5]/35 flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs text-[#873B5C] tabular-nums">
                  <span className="truncate">{r.yield_qty}</span>
                  <button
                    type="button"
                    onClick={() => setSelected(r)}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    Ver ficha
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
