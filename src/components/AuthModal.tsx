import React, { useState } from 'react';
import { X, Lock, Eye, EyeOff, KeyRound } from 'lucide-react';
import { apiFetch, setAuthToken } from '../api';
import type { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [websiteHp, setWebsiteHp] = useState('');
  const [resetCode, setResetCode] = useState('');

  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [legalNotice, setLegalNotice] = useState<'terms' | 'privacy' | null>(null);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('As palavras-passe não coincidem.');
        return;
      }
      if (!acceptTerms || !acceptPrivacy) {
        setError('Aceita os Termos e Condições e a Política de Privacidade para criar a tua conta.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setSuccessMsg(res.message);
        setMode('reset');
        setLoading(false);
        return;
      }

      if (mode === 'reset') {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            email,
            code: resetCode,
            new_password: password,
            confirm_password: confirmPassword,
          }),
        });
        setSuccessMsg(res.message);
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setLoading(false);
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';

      const payload =
        mode === 'login'
          ? { email, password }
          : {
              name,
              email,
              phone,
              password,
              confirm_password: confirmPassword,
              accept_terms: acceptTerms,
              accept_privacy: acceptPrivacy,
              website_hp: websiteHp,
            };

      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Não foi possível concluir a operação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D1B2B]/65 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-md bg-[#FFFFFF] rounded-2xl border border-[#E8B7C5] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#F6DCE4] tracking-wider">CONFEITEIRA MILIONÁRIA</p>
            <h2 className="font-display text-lg sm:text-xl tracking-wide leading-tight">
              {mode === 'login'
                ? 'ENTRAR NA CONTA'
                : mode === 'register'
                ? 'REGISTO DE MEMBRO'
                : mode === 'forgot'
                ? 'RECUPERAR PALAVRA-PASSE'
                : 'REDEFINIR PALAVRA-PASSE'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-white/80 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto">
          <div className="flex items-center gap-1 p-1 bg-[#FFF9F4] rounded-xl border border-[#E8B7C5] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login' ? 'bg-[#873B5C] text-white' : 'text-[#493A3D]/70 hover:text-[#873B5C]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'bg-[#873B5C] text-white' : 'text-[#493A3D]/70 hover:text-[#873B5C]'
              }`}
            >
              Criar Conta
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-[#FFF9F4] border border-[#D6B77A] text-xs text-[#5B403A] font-medium">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Honeypot anti-bot */}
            <input
              type="text"
              name="website_hp"
              tabIndex={-1}
              autoComplete="off"
              value={websiteHp}
              onChange={(e) => setWebsiteHp(e.target.value)}
              className="hidden"
            />

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#5B403A] mb-1">Nome completo *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria da Conceição"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50 focus:outline-none focus:border-[#873B5C]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#5B403A] mb-1">E-mail *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@exemplo.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50 focus:outline-none focus:border-[#873B5C]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#5B403A] mb-1">Número de telefone *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex: 923 000 000"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50 focus:outline-none focus:border-[#873B5C]"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-[#5B403A] mb-1">Código de recuperação *</label>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Código recebido da administração"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50"
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-semibold text-[#5B403A] mb-1">
                  {mode === 'reset' ? 'Nova palavra-passe *' : 'Palavra-passe *'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50 focus:outline-none focus:border-[#873B5C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#873B5C]/70 hover:text-[#873B5C] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {(mode === 'register' || mode === 'reset') && (
              <div>
                <label className="block text-xs font-semibold text-[#5B403A] mb-1">
                  Confirmar palavra-passe *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repete a palavra-passe"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50 focus:outline-none focus:border-[#873B5C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass((v) => !v)}
                    aria-label={showConfirmPass ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#873B5C]/70 hover:text-[#873B5C] cursor-pointer"
                  >
                    {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-2 pt-1 text-xs text-[#493A3D]">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 accent-[#873B5C]"
                  />
                  <span>
                    Aceito os{' '}
                    <button
                      type="button"
                      onClick={() => setLegalNotice(legalNotice === 'terms' ? null : 'terms')}
                      className="text-[#873B5C] font-semibold underline cursor-pointer"
                    >
                      Termos e Condições
                    </button>
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptPrivacy}
                    onChange={(e) => setAcceptPrivacy(e.target.checked)}
                    className="mt-0.5 accent-[#873B5C]"
                  />
                  <span>
                    Aceito a{' '}
                    <button
                      type="button"
                      onClick={() => setLegalNotice(legalNotice === 'privacy' ? null : 'privacy')}
                      className="text-[#873B5C] font-semibold underline cursor-pointer"
                    >
                      Política de Privacidade
                    </button>
                  </span>
                </label>

                {legalNotice && (
                  <div className="p-3 rounded-lg bg-[#FFF9F4] border border-[#E8B7C5] text-[11px] text-[#493A3D]/85">
                    {legalNotice === 'terms'
                      ? 'Termos e Condições: O acesso aos conteúdos formativos é pessoal, intransmissível e requer assinatura anual validada pela administração.'
                      : 'Política de Privacidade: Os dados recolhidos destinam-se exclusivamente à gestão da tua conta, validação de assinaturas, progresso e emissão de certificados.'}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 px-4 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-sm font-semibold rounded-xl hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {mode === 'forgot' || mode === 'reset' ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>
                {loading
                  ? 'A processar...'
                  : mode === 'login'
                  ? 'Entrar na Academia'
                  : mode === 'register'
                  ? 'Criar Conta de Membro'
                  : mode === 'forgot'
                  ? 'Solicitar Código de Recuperação'
                  : 'Confirmar Nova Palavra-Passe'}
              </span>
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-[#E8B7C5]/40 flex items-center justify-between text-xs">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                }}
                className="text-[#873B5C] font-medium hover:underline cursor-pointer"
              >
                Esqueci a palavra-passe
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="text-[#873B5C] font-medium hover:underline cursor-pointer"
              >
                Voltar ao início de sessão
              </button>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => setMode('reset')}
                className="text-[#D96B91] font-medium hover:underline cursor-pointer"
              >
                Já tenho um código
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
