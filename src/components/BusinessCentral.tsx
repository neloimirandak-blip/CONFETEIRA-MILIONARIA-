import React, { useEffect, useState } from 'react';
import {
  Calculator,
  ClipboardList,
  TrendingUp,
  Receipt,
  ShoppingBag,
  Megaphone,
  Target,
  Plus,
  Trash2,
  Edit3,
  Lock,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../api';
import { formatKz, SUBSCRIPTION_STATE_LABELS, type User } from '../types';
import { ResilientImage } from './ResilientImage';

interface BusinessCentralProps {
  user: User | null;
  onGoCheckout: () => void;
  onOpenAuth: () => void;
}

type ToolTab = 'calculator' | 'orders' | 'sales' | 'expenses' | 'catalog' | 'marketing' | 'goals';

interface IngredientRow {
  name: string;
  quantity: string;
  cost: number;
}

export const BusinessCentral: React.FC<BusinessCentralProps> = ({
  user,
  onGoCheckout,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<ToolTab>('calculator');
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Tool states
  const [calculations, setCalculations] = useState<any[]>([]);
  const [editingCalcId, setEditingCalcId] = useState<number | null>(null);
  const [productName, setProductName] = useState('');
  const [ingredients, setIngredients] = useState<IngredientRow[]>([
    { name: 'Farinha / Base', quantity: '500g', cost: 1200 },
  ]);
  const [packagingCost, setPackagingCost] = useState<number>(600);
  const [otherCosts, setOtherCosts] = useState<number>(500);
  const [qtyProduced, setQtyProduced] = useState<number>(12);
  const [sellingPrice, setSellingPrice] = useState<number>(800);

  const [orders, setOrders] = useState<any[]>([]);
  const [orderForm, setOrderForm] = useState({
    customer_name: '',
    customer_contact: '',
    product_name: '',
    quantity: 1,
    delivery_date: new Date().toISOString().slice(0, 10),
    total_amount: 0,
    notes: '',
  });

  const [sales, setSales] = useState<any[]>([]);
  const [saleForm, setSaleForm] = useState({
    product_name: '',
    quantity: 1,
    unit_price: 0,
    payment_channel: 'WhatsApp',
    sale_date: new Date().toISOString().slice(0, 10),
  });

  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseForm, setExpenseForm] = useState({
    category: 'Ingredientes',
    description: '',
    amount: 0,
    expense_date: new Date().toISOString().slice(0, 10),
  });

  const [catalog, setCatalog] = useState<any[]>([]);
  const [catalogForm, setCatalogForm] = useState({
    name: '',
    description: '',
    price: 0,
    image_url: '',
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [marketing, setMarketing] = useState<any[]>([]);
  const [marketingForm, setMarketingForm] = useState({
    platform: 'WhatsApp',
    title: '',
    caption_template: '',
    scheduled_date: new Date().toISOString().slice(0, 10),
    status: 'ideia',
  });

  const [goals, setGoals] = useState<any[]>([]);
  const [goalForm, setGoalForm] = useState({
    title: '',
    metric_type: 'Vendas (Kz)',
    target_value: 50000,
    current_value: 0,
    deadline: new Date().toISOString().slice(0, 10),
  });

  const isExpired =
    Boolean(user?.subscription_expires_at) &&
    new Date(user!.subscription_expires_at!).getTime() < Date.now();
  const hasAccess =
    user &&
    (user.role === 'admin' ||
      (user.subscription_status === 'active' && user.status === 'active' && !isExpired));

  const loadAll = async () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [sum, calcs, ords, sls, exps, cat, mkt, gls] = await Promise.all([
        apiFetch('/api/business/summary'),
        apiFetch('/api/business/calculations'),
        apiFetch('/api/business/orders'),
        apiFetch('/api/business/sales'),
        apiFetch('/api/business/expenses'),
        apiFetch('/api/business/catalog'),
        apiFetch('/api/business/marketing'),
        apiFetch('/api/business/goals'),
      ]);
      setSummary(sum);
      setCalculations(calcs);
      setOrders(ords);
      setSales(sls);
      setExpenses(exps);
      setCatalog(cat);
      setMarketing(mkt);
      setGoals(gls);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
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
          A MINHA CENTRAL DE NEGÓCIOS
        </h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/85 leading-relaxed">
          Aqui terás acesso à Calculadora de Custos e Lucros, Gestor de Encomendas, Vendas, Despesas, Catálogo
          Pessoal, Planeador de Publicações e Objectivos — todos guardados de forma privada na tua conta com assinatura activa.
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

  // Real-time profit calculation math
  const ingredientsTotal = ingredients.reduce((acc, row) => acc + (Number(row.cost) || 0), 0);
  const totalProductionCost = ingredientsTotal + (Number(packagingCost) || 0) + (Number(otherCosts) || 0);
  const safeQty = Math.max(1, Number(qtyProduced) || 1);
  const unitCost = totalProductionCost / safeQty;
  const potentialRevenue = (Number(sellingPrice) || 0) * safeQty;
  const estimatedGrossProfit = potentialRevenue - totalProductionCost;
  const estimatedMargin = potentialRevenue > 0 ? (estimatedGrossProfit / potentialRevenue) * 100 : 0;
  const breakEvenUnits =
    Number(sellingPrice) > 0 ? Math.ceil(totalProductionCost / Number(sellingPrice)) : 0;

  const saveCalculation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;
    const payload = {
      product_name: productName.trim(),
      ingredients,
      packaging_cost: Number(packagingCost) || 0,
      other_costs: Number(otherCosts) || 0,
      quantity_produced: safeQty,
      selling_price: Number(sellingPrice) || 0,
    };
    if (editingCalcId) {
      await apiFetch(`/api/business/calculations/${editingCalcId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } else {
      await apiFetch('/api/business/calculations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    setEditingCalcId(null);
    setProductName('');
    loadAll();
  };

  const loadCalcToEdit = (c: any) => {
    setEditingCalcId(c.id);
    setProductName(c.product_name);
    setIngredients(c.ingredients?.length ? c.ingredients : [{ name: '', quantity: '', cost: 0 }]);
    setPackagingCost(c.packaging_cost);
    setOtherCosts(c.other_costs);
    setQtyProduced(c.quantity_produced);
    setSellingPrice(c.selling_price);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ url: string }>('/api/upload', { method: 'POST', body: fd });
      setCatalogForm((prev) => ({ ...prev, image_url: res.url }));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const TABS: Array<{ id: ToolTab; label: string; icon: React.ElementType }> = [
    { id: 'calculator', label: 'Calculadora de Lucros', icon: Calculator },
    { id: 'orders', label: 'Encomendas', icon: ClipboardList },
    { id: 'sales', label: 'Vendas', icon: TrendingUp },
    { id: 'expenses', label: 'Despesas', icon: Receipt },
    { id: 'catalog', label: 'Catálogo Pessoal', icon: ShoppingBag },
    { id: 'marketing', label: 'Planeador Social', icon: Megaphone },
    { id: 'goals', label: 'Objectivos', icon: Target },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      {/* Header + 4-Metric Financial Strip */}
      <div className="space-y-6">
        <div className="border-l-[3px] border-[#D96B91] pl-3 sm:pl-4">
          <p className="text-[10px] sm:text-[11px] font-medium text-[#C98FA5]">GESTÃO ISOLADA DO TEU NEGÓCIO</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] leading-tight font-bold text-[#5B403A]">
            A Minha Central de Negócios
          </h1>
          <p className="text-xs sm:text-[13px] text-[#493A3D]/80 mt-1">
            Todos os números distinguem claramente faturação, despesas e margem estimada.
          </p>
        </div>

        {summary && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-3 sm:p-4">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Vendas Registadas</p>
              <p className="font-mono text-[clamp(0.95rem,3.8vw,1.25rem)] font-semibold text-[#5B403A] mt-1 tabular-nums break-words">
                {formatKz(summary.total_sales_amount)}
              </p>
              <p className="text-[11px] sm:text-xs text-[#C98FA5] mt-1 tabular-nums">{summary.sales_count} vendas</p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-3 sm:p-4">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Despesas Registadas</p>
              <p className="font-mono text-[clamp(0.95rem,3.8vw,1.25rem)] font-semibold text-[#5B403A] mt-1 tabular-nums break-words">
                {formatKz(summary.total_expenses_amount)}
              </p>
              <p className="text-[11px] sm:text-xs text-[#493A3D]/60 mt-1 tabular-nums">{summary.expenses_count} lançamentos</p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-3 sm:p-4">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Saldo Bruto (Vendas − Despesas)</p>
              <p className="font-mono text-[clamp(0.95rem,3.8vw,1.25rem)] font-semibold text-[#5B403A] mt-1 tabular-nums break-words">
                {formatKz(summary.estimated_net_balance)}
              </p>
              <p className="text-[11px] sm:text-xs text-[#493A3D]/60 mt-1">Fluxo registado</p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-3 sm:p-4">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Encomendas em Aberto</p>
              <p className="font-mono text-[clamp(0.95rem,3.8vw,1.25rem)] font-semibold text-[#5B403A] mt-1 tabular-nums">
                {summary.active_orders_count}
              </p>
              <p className="text-[11px] sm:text-xs text-[#C98FA5] mt-1 tabular-nums">{summary.catalog_count} produtos no catálogo</p>
            </div>
          </div>
        )}
      </div>

      {/* Tool Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto carousel-track border-b border-[#E8B7C5]/40 pb-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#5B403A] text-white'
                  : 'bg-[#FFFFFF] border border-[#E8B7C5]/50 text-[#493A3D] hover:bg-[#F6DCE4]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-48 bg-[#FFFFFF] border border-[#E8B7C5]/40 rounded-xl animate-pulse" />
      ) : (
        <>
          {/* 1. CALCULADORA DE CUSTOS E LUCROS */}
          {tab === 'calculator' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={saveCalculation}
                className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-[#5B403A]">
                    {editingCalcId ? 'Editar Cálculo de Produto' : 'Novo Cálculo de Preço e Lucro'}
                  </h2>
                  {editingCalcId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCalcId(null);
                        setProductName('');
                      }}
                      className="text-xs text-[#C98FA5] underline cursor-pointer"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#493A3D] mb-1">Nome do produto</label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="Ex: Caixa com 12 Bolas de Berlim"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] bg-[#FFF9F4]/50"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#493A3D]">Ingredientes utilizados</label>
                    <button
                      type="button"
                      onClick={() => setIngredients([...ingredients, { name: '', quantity: '', cost: 0 }])}
                      className="text-xs font-semibold text-[#5B403A] inline-flex items-center gap-1 hover:text-[#C98FA5] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar ingrediente
                    </button>
                  </div>

                  {ingredients.map((ing, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={ing.name}
                        onChange={(e) => {
                          const next = [...ingredients];
                          next[idx].name = e.target.value;
                          setIngredients(next);
                        }}
                        placeholder="Ingrediente"
                        className="col-span-12 sm:col-span-5 px-3 py-2 text-xs rounded-lg border border-[#E8B7C5]/80 bg-[#FFF9F4]/40"
                      />
                      <input
                        type="text"
                        value={ing.quantity}
                        onChange={(e) => {
                          const next = [...ingredients];
                          next[idx].quantity = e.target.value;
                          setIngredients(next);
                        }}
                        placeholder="Qtd (ex: 500g)"
                        className="col-span-5 sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[#E8B7C5]/80 bg-[#FFF9F4]/40"
                      />
                      <input
                        type="number"
                        min="0"
                        value={ing.cost}
                        onChange={(e) => {
                          const next = [...ingredients];
                          next[idx].cost = Number(e.target.value);
                          setIngredients(next);
                        }}
                        placeholder="Custo Kz"
                        className="col-span-5 sm:col-span-3 px-3 py-2 text-xs font-mono rounded-lg border border-[#E8B7C5]/80 bg-[#FFF9F4]/40 tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setIngredients(ingredients.filter((_, i) => i !== idx))}
                        aria-label="Remover ingrediente"
                        className="col-span-2 sm:col-span-1 flex justify-center text-[#493A3D]/50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div>
                    <label className="block text-xs text-[#493A3D] mb-1">Embalagem (Kz)</label>
                    <input
                      type="number"
                      min="0"
                      value={packagingCost}
                      onChange={(e) => setPackagingCost(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#493A3D] mb-1">Outros custos (Kz)</label>
                    <input
                      type="number"
                      min="0"
                      value={otherCosts}
                      onChange={(e) => setOtherCosts(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#493A3D] mb-1">Qtd produzida</label>
                    <input
                      type="number"
                      min="1"
                      value={qtyProduced}
                      onChange={(e) => setQtyProduced(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#493A3D] mb-1">Preço venda / un.</label>
                    <input
                      type="number"
                      min="0"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                </div>

                {/* Live Results Card */}
                <div className="bg-[#FFF9F4] border border-[#E8B7C5]/60 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Custo total da produção</p>
                    <p className="font-mono text-base font-semibold text-[#5B403A] tabular-nums">
                      {formatKz(totalProductionCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Custo unitário</p>
                    <p className="font-mono text-base font-semibold text-[#5B403A] tabular-nums">
                      {formatKz(unitCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Receita potencial</p>
                    <p className="font-mono text-base font-semibold text-[#5B403A] tabular-nums">
                      {formatKz(potentialRevenue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Lucro bruto estimado</p>
                    <p
                      className={`font-mono text-base font-semibold tabular-nums ${
                        estimatedGrossProfit >= 0 ? 'text-[#5B403A]' : 'text-red-700'
                      }`}
                    >
                      {formatKz(estimatedGrossProfit)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Margem estimada</p>
                    <p className="font-mono text-base font-semibold text-[#C98FA5] tabular-nums">
                      {estimatedMargin.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#493A3D]/70">Mínimo p/ cobrir custos</p>
                    <p className="font-mono text-base font-semibold text-[#5B403A] tabular-nums">
                      {breakEvenUnits} un.
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 bg-[#5B403A] text-white text-xs font-semibold rounded-lg hover:bg-[#493A3D] cursor-pointer"
                >
                  {editingCalcId ? 'Actualizar Cálculo' : 'Guardar Cálculo na Minha Conta'}
                </button>
              </form>

              {/* Saved Calculations */}
              <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#5B403A]">Cálculos Guardados</h3>
                {calculations.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70 py-8 text-center">
                    Ainda não guardaste nenhum cálculo. Preenche o formulário ao lado para guardar o teu primeiro
                    produto.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {calculations.map((c) => {
                      const ingSum = (c.ingredients || []).reduce((a: number, r: any) => a + (Number(r.cost) || 0), 0);
                      const totCost = ingSum + c.packaging_cost + c.other_costs;
                      const rev = c.selling_price * c.quantity_produced;
                      const prof = rev - totCost;
                      return (
                        <div
                          key={c.id}
                          className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/40 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-semibold text-[#5B403A]">{c.product_name}</h4>
                              <p className="text-xs text-[#493A3D]/70 tabular-nums">
                                {c.quantity_produced} un. · Preço {formatKz(c.selling_price)}/un.
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => loadCalcToEdit(c)}
                                aria-label="Editar cálculo"
                                className="p-1.5 text-[#5B403A] hover:bg-[#F6DCE4]/50 rounded cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/business/calculations/${c.id}`, { method: 'DELETE' });
                                  loadAll();
                                }}
                                aria-label="Eliminar cálculo"
                                className="p-1.5 text-[#493A3D]/60 hover:text-red-600 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E8B7C5]/30 tabular-nums">
                            <span>Custo: {formatKz(totCost)}</span>
                            <span>Receita: {formatKz(rev)}</span>
                            <span className="font-semibold text-[#5B403A]">Lucro est.: {formatKz(prof)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. GESTOR DE ENCOMENDAS */}
          {tab === 'orders' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/orders', { method: 'POST', body: JSON.stringify(orderForm) });
                  setOrderForm({
                    customer_name: '',
                    customer_contact: '',
                    product_name: '',
                    quantity: 1,
                    delivery_date: new Date().toISOString().slice(0, 10),
                    total_amount: 0,
                    notes: '',
                  });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Nova Encomenda</h2>
                <input
                  type="text"
                  required
                  placeholder="Nome do cliente"
                  value={orderForm.customer_name}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  placeholder="WhatsApp / Contacto"
                  value={orderForm.customer_contact}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_contact: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  required
                  placeholder="Produto encomendado"
                  value={orderForm.product_name}
                  onChange={(e) => setOrderForm({ ...orderForm, product_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min="1"
                    placeholder="Quantidade"
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm({ ...orderForm, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Valor total (Kz)"
                    value={orderForm.total_amount}
                    onChange={(e) => setOrderForm({ ...orderForm, total_amount: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                </div>
                <input
                  type="date"
                  required
                  value={orderForm.delivery_date}
                  onChange={(e) => setOrderForm({ ...orderForm, delivery_date: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <textarea
                  rows={2}
                  placeholder="Observações (sabor, dedicatória, endereço)"
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Registar Encomenda
                </button>
              </form>

              <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#5B403A]">Agenda de Encomendas</h3>
                {orders.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70 py-8 text-center">Nenhuma encomenda registada.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E8B7C5]/40 text-[#493A3D]/70">
                        <tr>
                          <th className="py-2.5 pr-3">Entrega</th>
                          <th className="py-2.5 pr-3">Cliente</th>
                          <th className="py-2.5 pr-3">Produto</th>
                          <th className="py-2.5 pr-3 text-right">Valor</th>
                          <th className="py-2.5 pr-3">Estado</th>
                          <th className="py-2.5 text-right">Acção</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8B7C5]/25">
                        {orders.map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 pr-3 font-mono tabular-nums whitespace-nowrap">{o.delivery_date}</td>
                            <td className="py-3 pr-3">
                              <p className="font-semibold text-[#5B403A]">{o.customer_name}</p>
                              <p className="text-[#493A3D]/60">{o.customer_contact}</p>
                            </td>
                            <td className="py-3 pr-3">
                              {o.quantity}× {o.product_name}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatKz(o.total_amount)}</td>
                            <td className="py-3 pr-3">
                              <select
                                value={o.status}
                                onChange={async (e) => {
                                  await apiFetch(`/api/business/orders/${o.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: e.target.value }),
                                  });
                                  loadAll();
                                }}
                                className="px-2 py-1 text-xs rounded border border-[#E8B7C5] bg-[#FFF9F4]"
                              >
                                <option value="pendente">Pendente</option>
                                <option value="em_producao">Em produção</option>
                                <option value="pronta">Pronta</option>
                                <option value="entregue">Entregue</option>
                                <option value="cancelada">Cancelada</option>
                              </select>
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/business/orders/${o.id}`, { method: 'DELETE' });
                                  loadAll();
                                }}
                                aria-label="Remover encomenda"
                                className="p-1.5 text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. GESTOR DE VENDAS */}
          {tab === 'sales' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/sales', { method: 'POST', body: JSON.stringify(saleForm) });
                  setSaleForm({
                    product_name: '',
                    quantity: 1,
                    unit_price: 0,
                    payment_channel: 'WhatsApp',
                    sale_date: new Date().toISOString().slice(0, 10),
                  });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Registar Venda</h2>
                <input
                  type="text"
                  required
                  placeholder="Produto vendido"
                  value={saleForm.product_name}
                  onChange={(e) => setSaleForm({ ...saleForm, product_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min="1"
                    placeholder="Qtd"
                    value={saleForm.quantity}
                    onChange={(e) => setSaleForm({ ...saleForm, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Preço unitário"
                    value={saleForm.unit_price}
                    onChange={(e) => setSaleForm({ ...saleForm, unit_price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                </div>
                <select
                  value={saleForm.payment_channel}
                  onChange={(e) => setSaleForm({ ...saleForm, payment_channel: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Presencial">Presencial</option>
                  <option value="Transferência Express">Transferência Express</option>
                </select>
                <input
                  type="date"
                  value={saleForm.sale_date}
                  onChange={(e) => setSaleForm({ ...saleForm, sale_date: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Guardar Venda
                </button>
              </form>

              <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#5B403A]">Histórico de Vendas</h3>
                {sales.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70 py-8 text-center">Ainda não registaste nenhuma venda.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E8B7C5]/40 text-[#493A3D]/70">
                        <tr>
                          <th className="py-2.5 pr-3">Data</th>
                          <th className="py-2.5 pr-3">Produto</th>
                          <th className="py-2.5 pr-3">Canal</th>
                          <th className="py-2.5 pr-3 text-right">Total</th>
                          <th className="py-2.5 text-right">Acção</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8B7C5]/25">
                        {sales.map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 pr-3 font-mono tabular-nums">{s.sale_date}</td>
                            <td className="py-3 pr-3 font-medium text-[#5B403A]">
                              {s.quantity}× {s.product_name}
                            </td>
                            <td className="py-3 pr-3">{s.payment_channel}</td>
                            <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                              {formatKz(s.total_amount)}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/business/sales/${s.id}`, { method: 'DELETE' });
                                  loadAll();
                                }}
                                className="p-1.5 text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. GESTOR DE DESPESAS */}
          {tab === 'expenses' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/expenses', { method: 'POST', body: JSON.stringify(expenseForm) });
                  setExpenseForm({
                    category: 'Ingredientes',
                    description: '',
                    amount: 0,
                    expense_date: new Date().toISOString().slice(0, 10),
                  });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Registar Despesa</h2>
                <select
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                >
                  <option value="Ingredientes">Ingredientes</option>
                  <option value="Embalagens">Embalagens</option>
                  <option value="Energia / Gás">Energia / Gás</option>
                  <option value="Transporte">Transporte</option>
                  <option value="Utensílios">Utensílios</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Descrição (ex: 5kg Farinha + Natas)"
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="Valor (Kz)"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                />
                <input
                  type="date"
                  value={expenseForm.expense_date}
                  onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Registar Despesa
                </button>
              </form>

              <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#5B403A]">Registo de Custos e Despesas</h3>
                {expenses.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70 py-8 text-center">Nenhuma despesa registada.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E8B7C5]/40 text-[#493A3D]/70">
                        <tr>
                          <th className="py-2.5 pr-3">Data</th>
                          <th className="py-2.5 pr-3">Categoria</th>
                          <th className="py-2.5 pr-3">Descrição</th>
                          <th className="py-2.5 pr-3 text-right">Valor</th>
                          <th className="py-2.5 text-right">Acção</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8B7C5]/25">
                        {expenses.map((ex) => (
                          <tr key={ex.id}>
                            <td className="py-3 pr-3 font-mono tabular-nums">{ex.expense_date}</td>
                            <td className="py-3 pr-3">{ex.category}</td>
                            <td className="py-3 pr-3 font-medium text-[#5B403A]">{ex.description}</td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatKz(ex.amount)}</td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/business/expenses/${ex.id}`, { method: 'DELETE' });
                                  loadAll();
                                }}
                                className="p-1.5 text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. CATÁLOGO PESSOAL */}
          {tab === 'catalog' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/catalog', { method: 'POST', body: JSON.stringify(catalogForm) });
                  setCatalogForm({ name: '', description: '', price: 0, image_url: '' });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Adicionar ao Catálogo</h2>
                <input
                  type="text"
                  required
                  placeholder="Nome do produto"
                  value={catalogForm.name}
                  onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <textarea
                  rows={3}
                  placeholder="Descrição comercial (sabores, tamanho, prazo)"
                  value={catalogForm.description}
                  onChange={(e) => setCatalogForm({ ...catalogForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="Preço (Kz)"
                  value={catalogForm.price}
                  onChange={(e) => setCatalogForm({ ...catalogForm, price: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                />
                <label className="flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-[#C98FA5] rounded-lg text-xs font-medium text-[#5B403A] cursor-pointer hover:bg-[#FFF9F4]">
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingPhoto
                      ? 'A carregar fotografia...'
                      : catalogForm.image_url
                      ? 'Fotografia carregada'
                      : 'Enviar fotografia do produto'}
                  </span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Publicar no Meu Catálogo
                </button>
              </form>

              <div className="lg:col-span-8">
                {catalog.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-10 text-center text-xs text-[#493A3D]/70">
                    O teu catálogo pessoal ainda está vazio. Adiciona o teu primeiro produto com fotografia e preço.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {catalog.map((item) => (
                      <div
                        key={item.id}
                        className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] bg-[#FFF9F4]">
                          <ResilientImage
                            src={item.image_url}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-display text-base font-semibold text-[#5B403A]">{item.name}</h4>
                              <span className="font-mono text-sm font-semibold text-[#5B403A] tabular-nums">
                                {formatKz(item.price)}
                              </span>
                            </div>
                            <p className="text-xs text-[#493A3D]/80 mt-1">{item.description}</p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-[#E8B7C5]/30 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/business/catalog/${item.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ is_available: !item.is_available }),
                                });
                                loadAll();
                              }}
                              className="text-[#C98FA5] font-medium cursor-pointer"
                            >
                              {item.is_available ? 'Disponível para encomenda' : 'Pausado'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/business/catalog/${item.id}`, { method: 'DELETE' });
                                loadAll();
                              }}
                              className="text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. PLANEADOR DE PUBLICAÇÕES */}
          {tab === 'marketing' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/marketing', { method: 'POST', body: JSON.stringify(marketingForm) });
                  setMarketingForm({
                    platform: 'WhatsApp',
                    title: '',
                    caption_template: '',
                    scheduled_date: new Date().toISOString().slice(0, 10),
                    status: 'ideia',
                  });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Planear Publicação</h2>
                <select
                  value={marketingForm.platform}
                  onChange={(e) => setMarketingForm({ ...marketingForm, platform: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                >
                  <option value="WhatsApp">Estados do WhatsApp</option>
                  <option value="Instagram">Instagram Reels / Feed</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Facebook">Facebook</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Tema da publicação"
                  value={marketingForm.title}
                  onChange={(e) => setMarketingForm({ ...marketingForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <textarea
                  rows={3}
                  placeholder="Texto ou legenda comercial..."
                  value={marketingForm.caption_template}
                  onChange={(e) => setMarketingForm({ ...marketingForm, caption_template: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <input
                  type="date"
                  value={marketingForm.scheduled_date}
                  onChange={(e) => setMarketingForm({ ...marketingForm, scheduled_date: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Guardar no Planeador
                </button>
              </form>

              <div className="lg:col-span-8 space-y-3">
                {marketing.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-10 text-center text-xs text-[#493A3D]/70">
                    Organiza aqui as tuas ideias de divulgação para WhatsApp, Instagram, Facebook e TikTok.
                  </div>
                ) : (
                  marketing.map((m) => (
                    <div
                      key={m.id}
                      className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-[#C98FA5]">
                          {m.platform} · <span className="font-mono tabular-nums">{m.scheduled_date}</span>
                        </p>
                        <h4 className="font-display text-base font-semibold text-[#5B403A]">{m.title}</h4>
                        {m.caption_template && <p className="text-xs text-[#493A3D]/80">{m.caption_template}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={m.status}
                          onChange={async (e) => {
                            await apiFetch(`/api/business/marketing/${m.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            loadAll();
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E8B7C5] bg-[#FFF9F4]"
                        >
                          <option value="ideia">Ideia</option>
                          <option value="agendado">Agendado</option>
                          <option value="publicado">Publicado</option>
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/business/marketing/${m.id}`, { method: 'DELETE' });
                            loadAll();
                          }}
                          className="p-1.5 text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 7. OBJECTIVOS DE NEGÓCIO */}
          {tab === 'goals' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/business/goals', { method: 'POST', body: JSON.stringify(goalForm) });
                  setGoalForm({
                    title: '',
                    metric_type: 'Vendas (Kz)',
                    target_value: 50000,
                    current_value: 0,
                    deadline: new Date().toISOString().slice(0, 10),
                  });
                  loadAll();
                }}
                className="lg:col-span-4 bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl font-semibold text-[#5B403A]">Definir Objectivo</h2>
                <input
                  type="text"
                  required
                  placeholder="Ex: Vender 30 caixas de rissóis este mês"
                  value={goalForm.title}
                  onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <select
                  value={goalForm.metric_type}
                  onChange={(e) => setGoalForm({ ...goalForm, metric_type: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                >
                  <option value="Vendas (Kz)">Vendas (Kz)</option>
                  <option value="Encomendas (un.)">Encomendas (unidades)</option>
                  <option value="Novos Clientes">Novos Clientes</option>
                  <option value="Reserva p/ Equipamento (Kz)">Reserva p/ Equipamento (Kz)</option>
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min="1"
                    placeholder="Meta"
                    value={goalForm.target_value}
                    onChange={(e) => setGoalForm({ ...goalForm, target_value: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Actual"
                    value={goalForm.current_value}
                    onChange={(e) => setGoalForm({ ...goalForm, current_value: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5] tabular-nums"
                  />
                </div>
                <input
                  type="date"
                  value={goalForm.deadline}
                  onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#5B403A] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Guardar Meta
                </button>
              </form>

              <div className="lg:col-span-8 space-y-4">
                {goals.length === 0 ? (
                  <div className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-10 text-center text-xs text-[#493A3D]/70">
                    Define metas claras de produção, clientes ou poupança para equipamento.
                  </div>
                ) : (
                  goals.map((g) => {
                    const pct = Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100));
                    return (
                      <div key={g.id} className="bg-[#FFFFFF] border border-[#E8B7C5]/50 rounded-xl p-5 space-y-3">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs text-[#C98FA5]">
                              {g.metric_type} · Prazo {g.deadline}
                            </p>
                            <h4 className="font-display text-lg font-semibold text-[#5B403A]">{g.title}</h4>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/business/goals/${g.id}`, { method: 'DELETE' });
                              loadAll();
                            }}
                            className="text-[#493A3D]/60 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="w-full h-2 bg-[#F6DCE4]/60 rounded-full overflow-hidden">
                          <div className="h-full bg-[#C98FA5]" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                          <span>
                            {g.current_value.toLocaleString('pt-PT')} / {g.target_value.toLocaleString('pt-PT')} ({pct}%)
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              defaultValue={g.current_value}
                              onBlur={async (e) => {
                                await apiFetch(`/api/business/goals/${g.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ current_value: Number(e.target.value) }),
                                });
                                loadAll();
                              }}
                              className="w-28 px-2.5 py-1 rounded border border-[#E8B7C5] font-mono text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
