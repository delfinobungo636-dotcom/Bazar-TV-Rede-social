import React, { useState, useEffect } from 'react';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { auth } from '../../../shared/services/firebase';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { ensureUserProfileDocument } from '../../../shared/services/userSyncService';
import { useNavigate } from 'react-router-dom';
import BazarSocialLogo from '../../../shared/components/BazarSocialLogo';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToRegister: () => void;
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

const LoginModal = ({ isOpen, onClose, onSwitchToRegister }: LoginModalProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [isConfigError, setIsConfigError] = useState(false);

  const navigate = useNavigate();
  const isDay = useTimeBasedTheme();

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResetSuccess('');
    setIsConfigError(false);

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      void ensureUserProfileDocument(cred.user);
      navigate('/clips');
      onClose();
    } catch (err: unknown) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      let errorMessage = 'Erro desconhecido.';

      switch (errorCode) {
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          errorMessage = 'Email ou senha errados.';
          break;
        case 'auth/too-many-requests':
          errorMessage = 'Muitas tentativas seguidas. Tenta novamente dentro de alguns minutos.';
          break;
        case 'auth/invalid-api-key':
          errorMessage = 'ERRO DE CONFIGURAÇÃO: API KEY inválida.';
          setIsConfigError(true);
          break;
        default:
          errorMessage = errorCode || 'Não foi possível entrar.';
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setResetSuccess('');
    setIsConfigError(false);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Escreve o teu email no campo acima para receberes o link de recuperação.');
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetSuccess(`Link de recuperação enviado para ${cleanEmail}. Verifica a caixa de entrada ou o spam.`);
    } catch (err: unknown) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      let errorMessage = 'Não foi possível enviar o email de recuperação.';

      if (errorCode === 'auth/user-not-found') {
        errorMessage = 'Nenhuma conta encontrada com este email.';
      } else if (errorCode === 'auth/invalid-email') {
        errorMessage = 'O formato do email é inválido.';
      } else if (errorCode === 'auth/too-many-requests') {
        errorMessage = 'Muitas tentativas seguidas. Aguarda alguns minutos.';
      }

      setError(errorMessage);
    } finally {
      setResetLoading(false);
    }
  };

  // Cores dinâmicas dia/noite para ecrã inteiro
  const bgClass = isDay ? 'bg-white text-zinc-900' : 'bg-[#141414] text-white';
  const inputBgClass = isDay
    ? 'bg-zinc-100 border-zinc-300 text-zinc-900'
    : 'bg-zinc-900/80 border-white/10 text-white';
  const closeBtnClass = isDay
    ? 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
    : 'bg-white/5 text-zinc-400 hover:text-white';
  const mutedTextClass = isDay ? 'text-zinc-600' : 'text-zinc-400';
  const linkTextClass = isDay ? 'text-zinc-900 hover:text-red-600' : 'text-white hover:text-red-500';

  return (
    <div
      className={`fixed inset-0 w-screen h-screen z-[999] flex flex-col justify-center items-center p-6 transition-colors duration-300 ${bgClass}`}
    >
      {/* Botão de Fechar no topo */}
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
          <p className={`text-xs mt-2 ${mutedTextClass}`}>Entra na tua conta Bazar Social para continuar</p>
        </div>

        {error && (
          <div
            className={`p-3 rounded-2xl text-xs font-semibold ${
              isConfigError
                ? 'bg-yellow-500/10 text-yellow-600 border border-yellow-500/20'
                : 'bg-red-500/10 text-red-600 border border-red-500/20'
            }`}
          >
            {error}
          </div>
        )}

        {resetSuccess && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-3 rounded-2xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>{resetSuccess}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3.5 text-xs">
          <input
            type="email"
            placeholder="Email"
            className={`w-full p-4 border rounded-2xl outline-none focus:border-red-600 transition-colors ${inputBgClass}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Senha"
            className={`w-full p-4 border rounded-2xl outline-none focus:border-red-600 transition-colors ${inputBgClass}`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="flex justify-end pt-0.5">
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading}
              className={`text-[11px] font-semibold underline transition-colors cursor-pointer disabled:opacity-50 ${linkTextClass}`}
            >
              {resetLoading ? 'A enviar link...' : 'Esqueci a minha senha'}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700 py-4 rounded-2xl font-bold tracking-wide transition-all shadow-lg shadow-red-900/30 active:scale-95 disabled:opacity-50 text-white mt-2 cursor-pointer"
          >
            {loading ? <Loader2 className="animate-spin mx-auto w-4 h-4" /> : 'Entrar'}
          </button>
        </form>

        <p className={`mt-6 text-center text-xs ${mutedTextClass}`}>
          Não tem conta?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className={`font-bold underline transition-colors cursor-pointer ${linkTextClass}`}
          >
            Criar conta grátis
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginModal;