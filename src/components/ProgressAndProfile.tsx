import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Printer, LogOut, Bell, Play, KeyRound } from 'lucide-react';
import { apiFetch } from '../api';
import { SUBSCRIPTION_STATE_LABELS, type AppView, type User, type UserProfile } from '../types';

interface ProgressAndProfileProps {
  mode: 'progress' | 'profile';
  user: User | null;
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onOpenLesson: (id: number) => void;
  onNavigate: (view: AppView) => void;
  onProfileSaved: () => void;
  onLogout: () => void;
}

export const ProgressAndProfile: React.FC<ProgressAndProfileProps> = ({
  mode,
  user,
  profile,
  onOpenAuth,
  onOpenLesson,
  onNavigate,
  onProfileSaved,
  onLogout,
}) => {
  const [progressData, setProgressData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    business_name: profile?.business_name || '',
    city: profile?.city || '',
    instagram: profile?.instagram || '',
    whatsapp: profile?.whatsapp || '',
    bio: profile?.bio || '',
  });
  const [savedMsg, setSavedMsg] = useState('');

  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  useEffect(() => {
    setForm({
      name: user?.name || '',
      phone: user?.phone || '',
      business_name: profile?.business_name || '',
      city: profile?.city || '',
      instagram: profile?.instagram || '',
      whatsapp: profile?.whatsapp || '',
      bio: profile?.bio || '',
    });
  }, [user, profile]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch('/api/student/progress')
      .then((d) => setProgressData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C] leading-tight">
          ACOMPANHAR O MEU PROGRESSO
        </h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/80">
          Entra na tua conta para acompanhar aulas concluídas, conquistas e emitir o teu certificado digital.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
        >
          Entrar na Academia
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/profile', { method: 'PUT', body: JSON.stringify(form) });
    setSavedMsg('Perfil actualizado com sucesso.');
    onProfileSaved();
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwdForm),
      });
      setPwdMsg('Palavra-passe actualizada com segurança.');
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err: any) {
      setPwdErr(err.message || 'Erro ao alterar palavra-passe.');
    }
  };

  if (mode === 'profile') {
    const isExpired =
      Boolean(user.subscription_expires_at) &&
      new Date(user.subscription_expires_at!).getTime() < Date.now();
    const stateLabel =
      user.role === 'admin'
        ? 'Acesso Administrativo Total'
        : SUBSCRIPTION_STATE_LABELS[isExpired && user.subscription_status === 'active' ? 'expired' : user.subscription_status];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8B7C5]/60 pb-5">
          <div className="border-l-[3px] border-[#D96B91] pl-3 sm:pl-4">
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">IDENTIDADE DA EMPREENDEDORA</p>
            <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.65rem)] leading-tight text-[#873B5C]">
              MEU PERFIL E NEGÓCIO
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[40px] px-4 py-2 bg-[#F6DCE4] text-[#873B5C] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Abrir Administração
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-4 py-2 border border-[#E8B7C5] text-[#873B5C] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Terminar Sessão</span>
            </button>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#D96B91]">ESTADO DA ASSINATURA</p>
            <p className="font-display text-xl text-[#873B5C]">{stateLabel}</p>
            {user.subscription_starts_at && (
              <p className="text-xs text-[#493A3D]/70 tabular-nums">
                Início: {user.subscription_starts_at.slice(0, 10)}
              </p>
            )}
            {user.subscription_expires_at && (
              <p className="text-xs text-[#493A3D]/70 tabular-nums">
                Válida até: {user.subscription_expires_at.slice(0, 10)}
              </p>
            )}
          </div>
          {user.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="min-h-[44px] px-5 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Gerir Assinatura e Pagamentos
            </button>
          )}
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs"
        >
          <h2 className="font-display text-xl text-[#873B5C]">Dados Pessoais e da Tua Marca</h2>
          {savedMsg && <p className="text-xs font-semibold text-[#D96B91]">{savedMsg}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Nome completo</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Telefone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Nome da tua confeitaria / marca</label>
              <input
                type="text"
                placeholder="Ex: Atelier Doce Encanto"
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Cidade / Bairro</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">WhatsApp Comercial</label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">Instagram / TikTok</label>
              <input
                type="text"
                placeholder="@suaconfeitaria"
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">Apresentação comercial</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Descreve o que produzes e como entregas..."
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            Guardar Perfil
          </button>
        </form>

        {/* Security & Password Change Card */}
        <form
          onSubmit={handleChangePassword}
          className="bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-6 sm:p-8 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#D96B91]" />
            <h2 className="font-display text-xl text-[#873B5C]">Segurança e Palavra-Passe</h2>
          </div>
          {pwdMsg && <p className="text-xs font-semibold text-[#873B5C]">{pwdMsg}</p>}
          {pwdErr && <p className="text-xs font-semibold text-red-700">{pwdErr}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="password"
              required
              placeholder="Palavra-passe actual"
              value={pwdForm.current_password}
              onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Nova palavra-passe (mín. 8)"
              value={pwdForm.new_password}
              onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Confirmar nova palavra-passe"
              value={pwdForm.confirm_password}
              onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-5 py-2 border border-[#873B5C] text-[#873B5C] hover:bg-[#F6DCE4]/40 text-xs font-semibold rounded-xl cursor-pointer"
          >
            Actualizar Palavra-Passe
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-10 space-y-10">
      <div className="border-b border-[#E8B7C5]/60 pb-5 print:hidden">
        <div className="border-l-[3px] border-[#D96B91] pl-3 sm:pl-4">
          <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">ACOMPANHAMENTO DA ALUNA</p>
          <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] leading-tight text-[#873B5C]">
            MEU PROGRESSO E CERTIFICADO
          </h1>
        </div>
      </div>

      {loading || !progressData ? (
        <div className="h-48 bg-[#FFFFFF] rounded-2xl animate-pulse" />
      ) : (
        <>
          {/* Progress KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 print:hidden">
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Fase Actual</p>
              <p className="font-display text-[clamp(1rem,3.6vw,1.125rem)] text-[#873B5C] mt-1 truncate">
                {progressData.current_phase?.code || 'FASE 01'}
              </p>
              <p className="text-[11px] sm:text-xs text-[#D96B91] truncate">{progressData.current_phase?.title}</p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Progresso Geral</p>
              <p className="font-mono text-[clamp(1.125rem,4.5vw,1.5rem)] font-semibold text-[#873B5C] mt-1 tabular-nums">
                {progressData.progress_percent}%
              </p>
              <p className="text-[11px] sm:text-xs text-[#493A3D]/60 tabular-nums">
                {progressData.completed_lessons} de {progressData.total_lessons} aulas
              </p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-3.5 sm:p-5">
              <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Módulos Concluídos</p>
              <p className="font-mono text-[clamp(1.125rem,4.5vw,1.5rem)] font-semibold text-[#873B5C] mt-1 tabular-nums">
                {progressData.completed_modules}/{progressData.total_modules}
              </p>
              <p className="text-[11px] sm:text-xs text-[#D96B91]">Percurso prático</p>
            </div>
            <div className="min-w-0 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between">
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs text-[#493A3D]/70">Próxima Aula</p>
                <p className="text-xs sm:text-sm font-semibold text-[#5B403A] mt-1 line-clamp-2 break-words">
                  {progressData.next_lesson?.title || 'Formação concluída'}
                </p>
              </div>
              {progressData.next_lesson && (
                <button
                  type="button"
                  onClick={() => onOpenLesson(progressData.next_lesson.id)}
                  className="mt-2 text-xs font-semibold text-[#D96B91] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current shrink-0" /> Abrir aula
                </button>
              )}
            </div>
          </div>

          {/* Achievements + Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 print:hidden">
            <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl text-[#873B5C]">Conquistas Registadas</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {progressData.achievements.map((ach: any) => (
                  <div
                    key={ach.key}
                    className={`p-4 rounded-xl border flex items-center gap-3 ${
                      ach.achieved
                        ? 'bg-[#FFF9F4] border-[#D6B77A]'
                        : 'bg-[#FFFFFF] border-[#E8B7C5]/40 opacity-65'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 ${ach.achieved ? 'text-[#D96B91]' : 'text-[#493A3D]/30'}`}
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#5B403A]">{ach.title}</p>
                      <p className="text-[11px] text-[#493A3D]/70">
                        {ach.achieved ? 'Actividade concluída' : 'Por concluir'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5]/70 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-[#873B5C] inline-flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#D96B91]" /> Notificações
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/notifications/read', { method: 'POST' });
                    const fresh = await apiFetch('/api/student/progress');
                    setProgressData(fresh);
                  }}
                  className="text-xs text-[#D96B91] underline cursor-pointer"
                >
                  Marcar lidas
                </button>
              </div>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {progressData.notifications?.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70">Sem notificações recentes.</p>
                ) : (
                  progressData.notifications.map((n: any) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-xl border text-xs ${
                        n.is_read ? 'bg-[#FFF9F4]/50 border-[#E8B7C5]/40' : 'bg-[#F6DCE4]/40 border-[#D96B91]/60'
                      }`}
                    >
                      <p className="font-semibold text-[#873B5C]">{n.title}</p>
                      <p className="text-[#493A3D]/80 mt-0.5">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Digital Certificate Section */}
          <section className="bg-[#FFFFFF] border border-[#D6B77A] rounded-2xl p-4 sm:p-10 space-y-6">
            {progressData.certificate ? (
              <div className="text-center space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <span className="text-xs font-semibold text-[#D96B91]">CERTIFICADO DIGITAL OFICIAL</span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir / Guardar PDF</span>
                  </button>
                </div>

                <div className="border-2 border-[#D6B77A]/70 rounded-xl p-5 sm:p-10 bg-gradient-to-br from-[#FFF9F4] via-[#FFFFFF] to-[#F6DCE4]/25 space-y-4">
                  <Award className="w-9 h-9 mx-auto text-[#D6B77A]" />
                  <p className="text-[10px] sm:text-[11px] tracking-[0.16em] sm:tracking-[0.2em] text-[#D96B91] font-semibold">
                    ACADEMIA DIGITAL CONFEITEIRA MILIONÁRIA
                  </p>
                  <h2 className="font-display text-[clamp(1.25rem,4vw,1.75rem)] leading-tight text-[#873B5C]">
                    CERTIFICADO DE CONCLUSÃO
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[#493A3D]/80 max-w-xl mx-auto">
                    Certificamos que a empreendedora abaixo identificada concluiu com aproveitamento o percurso
                    formativo de produção artesanal, precificação, marketing digital, vendas e gestão comercial:
                  </p>
                  <p className="font-display text-[clamp(1.1rem,3.5vw,1.5rem)] text-[#873B5C] underline decoration-[#D6B77A] underline-offset-8">
                    {progressData.certificate.student_name}
                  </p>
                  <p className="text-xs text-[#493A3D]/75">{progressData.certificate.course_title}</p>
                  <div className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#5B403A] border-t border-[#E8B7C5]/40">
                    <div>
                      <p className="text-[#493A3D]/60">Formadora</p>
                      <p className="font-semibold">{progressData.certificate.instructor_name}</p>
                    </div>
                    <div>
                      <p className="text-[#493A3D]/60">Data de Emissão</p>
                      <p className="font-mono tabular-nums">{progressData.certificate.issued_at.slice(0, 10)}</p>
                    </div>
                    <div>
                      <p className="text-[#493A3D]/60">Registo Único</p>
                      <p className="font-mono font-semibold">{progressData.certificate.certificate_code}</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-3 py-4">
                <Award className="w-9 h-9 mx-auto text-[#D6B77A]" />
                <h2 className="font-display text-2xl text-[#873B5C]">CERTIFICADO DIGITAL</h2>
                <p className="text-sm text-[#493A3D]/80 max-w-lg mx-auto">
                  Conclui pelo menos 80% das aulas da academia para desbloquear automaticamente o teu Certificado
                  Digital com código de verificação único. Progresso actual:{' '}
                  <strong className="tabular-nums">{progressData.progress_percent}%</strong>.
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
