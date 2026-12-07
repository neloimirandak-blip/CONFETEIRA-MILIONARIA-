import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Upload, CreditCard, Building2, Clock } from 'lucide-react';
import { apiFetch } from '../api';
import { formatKz, SUBSCRIPTION_STATE_LABELS, type SubscriptionPlan, type User } from '../types';

interface SubscriptionCheckoutProps {
  plans: SubscriptionPlan[];
  settings: Record<string, string>;
  user: User | null;
  onOpenAuth: () => void;
  onSubscriptionUpdated: (user: User) => void;
  onGoHome: () => void;
}

export const SubscriptionCheckout: React.FC<SubscriptionCheckoutProps> = ({
  plans,
  settings,
  user,
  onOpenAuth,
  onSubscriptionUpdated,
  onGoHome,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<number>(plans[0]?.id || 0);
  const [memberName, setMemberName] = useState(user?.name || '');
  const [memberEmail, setMemberEmail] = useState(user?.email || '');
  const [memberPhone, setMemberPhone] = useState(user?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<'express' | 'iban_bai'>('express');
  const [referenceCode, setReferenceCode] = useState('');
  const [requestDate, setRequestDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<{ id: number; status: string; planName: string; amount: number } | null>(null);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [myPayments, setMyPayments] = useState<any[]>([]);

  useEffect(() => {
    if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans]);

  useEffect(() => {
    if (user) {
      setMemberName(user.name);
      setMemberEmail(user.email);
      setMemberPhone(user.phone);
      apiFetch('/api/subscriptions/my-payments')
        .then((rows) => setMyPayments(rows))
        .catch(() => {});
    }
  }, [user?.id]);

  const expressNumber = settings.payment_express_number || '942644781';
  const ibanBai = settings.payment_iban_bai || '004000002578325510147';
  const accountHolder = settings.payment_account_holder || 'AMELIA NGUEVE JAIME';

  const copyValue = (key: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('plan_id', String(selectedPlanId));
      fd.append('member_name', memberName.trim());
      fd.append('member_email', memberEmail.trim());
      fd.append('member_phone', memberPhone.trim());
      fd.append('payment_method', paymentMethod);
      fd.append('reference_code', referenceCode.trim());
      fd.append('request_date', requestDate);
      fd.append('notes', notes.trim());
      if (proofFile) {
        fd.append('proof', proofFile);
      }

      const res = await apiFetch<{ payment_id: number; status: string; user: User }>(
        '/api/subscriptions/submit-payment',
        { method: 'POST', body: fd }
      );

      onSubscriptionUpdated(res.user);
      setSubmittedOrder({
        id: res.payment_id,
        status: res.status,
        planName: selectedPlan?.name || 'Assinatura',
        amount: selectedPlan?.price_aoa || 0,
      });
      setReferenceCode('');
      setNotes('');
      setProofFile(null);

      const history = await apiFetch('/api/subscriptions/my-payments');
      setMyPayments(history);
    } catch (err: any) {
      setError(err.message || 'Erro ao submeter pedido de assinatura.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-8 py-10 space-y-10">
      <div className="border-b border-[#E8B7C5]/60 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="border-l-[3px] border-[#D96B91] pl-3 sm:pl-4 min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">ASSINATURA E ACESSO PREMIUM</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] leading-tight text-[#873B5C]">
            PEDIDO DE ASSINATURA E PAGAMENTO
          </h1>
          <p className="text-xs sm:text-[13px] text-[#493A3D]/80 mt-1 max-w-2xl leading-relaxed">
            Submete o teu pedido de assinatura e anexa o comprovativo de transferência. O acesso é liberado após
            confirmação pela administração.
          </p>
        </div>

        {user && (
          <div className="text-xs bg-[#FFFFFF] border border-[#E8B7C5] rounded-xl px-4 py-2.5 shrink-0">
            <span className="text-[#493A3D]/70">Estado actual: </span>
            <strong className="text-[#873B5C]">{SUBSCRIPTION_STATE_LABELS[user.subscription_status]}</strong>
          </div>
        )}
      </div>

      {/* Confirmation Page Banner when order submitted */}
      {submittedOrder && (
        <section className="bg-[#FFFFFF] border-2 border-[#D6B77A] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D96B91]">CONFIRMAÇÃO DE PEDIDO #{submittedOrder.id}</p>
              <h2 className="font-display text-2xl text-[#873B5C]">
                {submittedOrder.status === 'payment_review'
                  ? 'PAGAMENTO SUBMETIDO PARA ANÁLISE'
                  : 'PEDIDO DE ASSINATURA PENDENTE'}
              </h2>
              <p className="text-sm text-[#493A3D]/85">
                Plano: <strong>{submittedOrder.planName}</strong> ({formatKz(submittedOrder.amount)}). A nossa equipa
                irá validar o comprovativo e notificar-te assim que o teu acesso premium for activado.
              </p>
            </div>
            <Clock className="w-8 h-8 text-[#D6B77A] shrink-0" />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGoHome}
              className="px-5 py-2.5 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Voltar à Página Inicial
            </button>
            <button
              type="button"
              onClick={() => setSubmittedOrder(null)}
              className="px-5 py-2.5 border border-[#E8B7C5] text-[#5B403A] text-xs font-semibold rounded-xl cursor-pointer"
            >
              Submeter Outro Pedido
            </button>
          </div>
        </section>
      )}

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {plans.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlanId(plan.id)}
              className={`text-left p-6 sm:p-8 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between gap-6 shadow-xs ${
                isSelected
                  ? 'bg-[#FFFFFF] border-[#873B5C] ring-2 ring-[#E8B7C5]'
                  : 'bg-[#FFFFFF] border-[#E8B7C5]/70 hover:border-[#D96B91]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D96B91]">
                    DURAÇÃO: {plan.duration_days} DIAS
                  </span>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-[#873B5C]" />}
                </div>
                <h2 className="font-display text-[clamp(1.05rem,3vw,1.35rem)] text-[#873B5C] leading-snug">
                  {plan.name}
                </h2>
                <p className="font-mono text-xl sm:text-2xl font-bold text-[#5B403A] tabular-nums">
                  {formatKz(plan.price_aoa)}
                </p>
                <p className="text-xs sm:text-[13px] text-[#493A3D]/80">{plan.description}</p>
              </div>

              <ul className="space-y-2 pt-4 border-t border-[#E8B7C5]/40 text-xs sm:text-sm text-[#493A3D]">
                {plan.features.map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#D96B91] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      {/* Offline Payment Data & Full Order Submission Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#FFF9F4] border border-[#E8B7C5] rounded-2xl p-5 sm:p-7 space-y-5 h-fit">
          <div className="border-l-[3px] border-[#D96B91] pl-3">
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">DADOS DE PAGAMENTO OFFLINE</p>
            <h3 className="font-display text-[clamp(1rem,3vw,1.25rem)] leading-tight text-[#873B5C] mt-0.5">
              CONTA OFICIAL DA ACADEMIA
            </h3>
          </div>

          <div className="space-y-4">
            <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5B403A] inline-flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#D96B91]" /> Transferência Express
                </span>
                <button
                  type="button"
                  onClick={() => copyValue('express', expressNumber)}
                  className="text-xs text-[#873B5C] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey === 'express' ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <p className="font-mono text-lg font-bold text-[#5B403A] tabular-nums">{expressNumber}</p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5B403A] inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#D96B91]" /> IBAN Banco BAI
                </span>
                <button
                  type="button"
                  onClick={() => copyValue('iban', ibanBai)}
                  className="text-xs text-[#873B5C] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey === 'iban' ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <p className="font-mono text-sm sm:text-base font-bold text-[#5B403A] break-all tabular-nums">
                {ibanBai}
              </p>
            </div>

            <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-xl p-4 space-y-1">
              <p className="text-xs text-[#493A3D]/70">Titular</p>
              <p className="text-sm font-bold text-[#5B403A] tracking-wide">{accountHolder}</p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-5 sm:p-8 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E8B7C5]/40">
            <h3 className="font-display text-[clamp(1rem,3vw,1.25rem)] leading-tight text-[#873B5C]">
              FORMULÁRIO DE PEDIDO DE ASSINATURA
            </h3>
            {selectedPlan && (
              <span className="font-mono text-sm font-bold text-[#873B5C] tabular-nums">
                Valor: {formatKz(selectedPlan.price_aoa)}
              </span>
            )}
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Nome do membro *</label>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">E-mail *</label>
              <input
                type="email"
                required
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Telefone *</label>
              <input
                type="tel"
                required
                value={memberPhone}
                onChange={(e) => setMemberPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Data do pedido *</label>
              <input
                type="date"
                required
                value={requestDate}
                onChange={(e) => setRequestDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setPaymentMethod('express')}
              className={`p-3.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                paymentMethod === 'express'
                  ? 'border-[#873B5C] bg-[#F6DCE4]/40 text-[#873B5C]'
                  : 'border-[#E8B7C5] text-[#493A3D]'
              }`}
            >
              Transferência Express ({expressNumber})
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('iban_bai')}
              className={`p-3.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                paymentMethod === 'iban_bai'
                  ? 'border-[#873B5C] bg-[#F6DCE4]/40 text-[#873B5C]'
                  : 'border-[#E8B7C5] text-[#493A3D]'
              }`}
            >
              Transferência IBAN BAI
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">
              Referência ou informação da transacção *
            </label>
            <input
              type="text"
              required
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="Ex: EXP-849201 ou número do talão"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">
              Comprovativo de pagamento (Imagem ou PDF — recomendado)
            </label>
            <label className="flex items-center justify-center gap-2 p-4 border border-dashed border-[#D96B91] rounded-xl text-xs font-medium text-[#873B5C] cursor-pointer hover:bg-[#FFF9F4]">
              <Upload className="w-4 h-4" />
              <span>{proofFile ? `Ficheiro: ${proofFile.name}` : 'Anexar comprovativo (JPG, PNG, WebP ou PDF)'}</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">Observações</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes adicionais da transferência"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5]"
            />
          </div>

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full min-h-[46px] bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Iniciar Sessão ou Criar Conta para Submeter Pedido
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'A registar pedido...' : 'Submeter Pedido para Análise'}
            </button>
          )}
        </form>
      </div>

      {/* Payment History */}
      {user && myPayments.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-[clamp(1rem,3vw,1.25rem)] text-[#873B5C]">
            HISTÓRICO DE PEDIDOS E PAGAMENTOS
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8B7C5]/50 text-[#493A3D]/70">
                <tr>
                  <th className="py-2.5 pr-3">Data</th>
                  <th className="py-2.5 pr-3">Plano</th>
                  <th className="py-2.5 pr-3">Método</th>
                  <th className="py-2.5 pr-3">Referência</th>
                  <th className="py-2.5 pr-3 text-right">Valor</th>
                  <th className="py-2.5 pr-3">Estado</th>
                  <th className="py-2.5">Obs. Administração</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8B7C5]/30">
                {myPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-mono tabular-nums">{p.created_at.slice(0, 10)}</td>
                    <td className="py-3 pr-3 font-semibold text-[#5B403A]">{p.plan_name}</td>
                    <td className="py-3 pr-3">{p.payment_method === 'express' ? 'Express' : 'IBAN BAI'}</td>
                    <td className="py-3 pr-3 font-mono">{p.reference_code}</td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums">{formatKz(p.amount_aoa)}</td>
                    <td className="py-3 pr-3 font-semibold text-[#873B5C]">
                      {p.status === 'approved'
                        ? 'Aprovado · Activo'
                        : p.status === 'payment_review'
                        ? 'Pagamento em análise'
                        : p.status === 'pending_request'
                        ? 'Pedido pendente'
                        : p.status === 'suspended'
                        ? 'Suspenso'
                        : p.status === 'refunded'
                        ? 'Reembolsado'
                        : 'Recusado'}
                    </td>
                    <td className="py-3 text-[#493A3D]/75">{p.admin_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
