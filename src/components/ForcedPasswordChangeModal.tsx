import React, { useState } from 'react';
import { ShieldAlert, Eye, EyeOff, KeyRound } from 'lucide-react';
import { apiFetch } from '../api';
import type { User } from '../types';

interface ForcedPasswordChangeModalProps {
  user: User;
  onPasswordChanged: () => void;
}

export const ForcedPasswordChangeModal: React.FC<ForcedPasswordChangeModalProps> = ({
  user,
  onPasswordChanged,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('A nova palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação da nova palavra-passe não coincide.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      onPasswordChanged();
    } catch (err: any) {
      setError(err.message || 'Não foi possível actualizar a palavra-passe.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D1B2B]/80 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#D6B77A] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white flex items-center gap-3">
          <ShieldAlert className="w-6 h-6 text-[#D6B77A] shrink-0" />
          <div>
            <p className="text-[11px] font-semibold text-[#F6DCE4] tracking-wider">SEGURANÇA OBRIGATÓRIA</p>
            <h2 className="font-display text-xl tracking-wide">ALTERAR PALAVRA-PASSE INICIAL</h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#493A3D]/85 leading-relaxed">
            Iniciaste sessão com o acesso inicial configurado para <strong className="text-[#873B5C]">{user.email}</strong>.
            Por motivos de segurança, deves definir uma nova palavra-passe pessoal antes de aceder à administração.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">Palavra-passe actual *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Palavra-passe utilizada no login"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">Nova palavra-passe * (mín. 8 caracteres)</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label="Mostrar ou ocultar palavra-passe"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#873B5C]/70 cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5B403A] mb-1">Confirmar nova palavra-passe *</label>
            <input
              type={showNew ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E8B7C5] bg-[#FFF9F4]/50"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[44px] bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            <span>{saving ? 'A actualizar...' : 'Guardar Nova Palavra-Passe e Continuar'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
