import React, { useState, useEffect } from 'react';
import { X, Loader2, AlertCircle, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { auth } from '../../../shared/services/firebase';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { ensureUserProfileDocument } from '../../../shared/services/userSyncService';
import BazarSocialLogo from '../../../shared/components/BazarSocialLogo';

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToLogin: () => void;
}

const useTimeBasedTheme = (): boolean => {
  const [isDayTime, setIsDayTime] = useState<boolean>(true);
  useEffect(() => {
    const checkTime = () => {
      const hour = new Date().getHours();
      setIsDayTime(hour >= 6 && hour < 19);
    };
    checkTime();
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);
  return isDayTime;
};

const RegisterModal = ({ isOpen, onClose, onSwitchToLogin }: RegisterModalProps) => {
  const isDay = useTimeBasedTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  if (!isOpen) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResetSuccess('');

    if (password !== confirmPassword) {
      setError('As palavras-passe não coincidem.');
      setLoading(false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const user = userCredential.user;
      const cleanName = name.trim();

      await updateProfile(user, { displayName: cleanName }).catch(() => {});
      await ensureUserProfileDocument(user, { name: cleanName, plan: 'membro' });

      onClose();
    } catch (err: unknown) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      let errorMessage = 'Ocorreu um erro. Tente novamente.';

      if (errorCode === 'auth/email-already-in-use') {
        errorMessage = 'Este email já está a ser usado. Tente fazer Login ou recupere a senha abaixo.';
      }
      if (errorCode === 'auth/weak-password') {
        errorMessage = 'A palavra-passe é muito fraca. Use pelo menos 6 caracteres.';
      }
      if (errorCode === 'auth/invalid-email') {
        errorMessage = 'O formato do email é inválido.';
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setResetSuccess('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Escreva o seu email no campo acima para receber o link de recuperação.');
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetSuccess(`Link de recuperação enviado para ${cleanEmail}. Verifique a caixa de entrada ou o spam.`);
    } catch (err: unknown) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      let errorMessage = 'Não foi possível enviar o email de recuperação.';

      if (errorCode === 'auth/user-not-found') {
        errorMessage = 'Nenhuma conta encontrada com este email.';
      }
      if (errorCode === 'auth/invalid-email') {
        errorMessage = 'O formato do email é inválido.';
      }
      if (errorCode === 'auth/too-many-requests') {
        errorMessage = 'Muitas tentativas seguidas. Aguarde alguns minutos.';
      }

      setError(errorMessage);
    } finally {
      setResetLoading(false);
    }
  };

  const bgClass = isDay ? 'bg-white text-zinc-900' : 'bg-black text-white';
  const inputBgClass = isDay
    ? 'bg-white border-zinc-300 text-zinc-900'
    : 'bg-zinc-900 border-zinc-700 text-white';
  const labelTextClass = isDay ? 'text-zinc-600' : 'text-zinc-400';
  const closeBtnClass = isDay
    ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
    : 'bg-white/5 text-zinc-400 hover:text-white';
  const linkTextClass = isDay ? 'text-zinc-900 hover:text-red-600' : 'text-white hover:text-red-500';

  return (
    <div
      className={`fixed inset-0 w-screen h-screen z-[500] flex flex-col justify-center items-center p-6 overflow-y-auto transition-colors duration-300 ${bgClass}`}
    >
      <button
        onClick={onClose}
        className={`absolute top-6 right-6 p-3 rounded-full transition-colors cursor-pointer ${closeBtnClass}`}
        aria-label="Fechar"
      >
        <X size={20} />
      </button>

      <div className="w-full max-w-sm mx-auto space-y-6">
        <div className="text-center flex flex-col items-center">
          <BazarSocialLogo variant={isDay ? 'light' : 'dark'} size="lg" />
          <p className={`text-xs mt-2 ${labelTextClass}`}>Cria a tua conta grátis na Bazar Social</p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500 text-red-500 p-3 rounded-2xl text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" /> <span>{error}</span>
          </div>
        )}

        {resetSuccess && (
          <div className="bg-emerald-500/10 border border-emerald-500 text-emerald-500 p-3 rounded-2xl text-xs flex items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0" /> <span>{resetSuccess}</span>
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
          <div>
            <label className={`block text-[10px] font-bold uppercase mb-1 ${labelTextClass}`}>
              Nome Completo
            </label>
            <input
              type="text"
              required
              placeholder="Ex: João Silva"
              className={`w-full border rounded-2xl p-3.5 outline-none focus:border-red-600 transition ${inputBgClass}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-bold uppercase mb-1 ${labelTextClass}`}>
              Email
            </label>
            <input
              type="email"
              required
              placeholder="o.seu@email.com"
              className={`w-full border rounded-2xl p-3.5 outline-none focus:border-red-600 transition ${inputBgClass}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="relative">
            <label className={`block text-[10px] font-bold uppercase mb-1 ${labelTextClass}`}>
              Palavra-passe
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="Mínimo 6 caracteres"
              className={`w-full border rounded-2xl p-3.5 pr-11 outline-none focus:border-red-600 transition ${inputBgClass}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className={`absolute right-4 top-8 ${labelTextClass}`}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <div className="relative">
            <label className={`block text-[10px] font-bold uppercase mb-1 ${labelTextClass}`}>
              Confirmar Palavra-passe
            </label>
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              required
              placeholder="Repita a palavra-passe"
              className={`w-full border rounded-2xl p-3.5 pr-11 outline-none focus:border-red-600 transition ${inputBgClass}`}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className={`absolute right-4 top-8 ${labelTextClass}`}
            >
              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className="flex justify-end pt-0.5">
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading}
              className={`text-[11px] font-semibold underline transition-colors cursor-pointer disabled:opacity-50 ${linkTextClass}`}
            >
              {resetLoading ? 'A enviar link...' : 'Esqueci a minha palavra-passe'}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-2xl transition disabled:opacity-50 flex items-center justify-center gap-2 mt-2 shadow-lg shadow-red-900/30 cursor-pointer"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : 'Registar Conta'}
          </button>
        </form>

        <p className={`mt-6 text-center text-xs ${labelTextClass}`}>
          Já tem conta?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className={`font-bold underline transition-colors cursor-pointer ${linkTextClass}`}
          >
            Entrar
          </button>
        </p>
      </div>
    </div>
  );
};

export default RegisterModal;