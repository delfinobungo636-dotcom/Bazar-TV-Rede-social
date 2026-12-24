// src/modules/auth/auth.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthService } from './auth.service';
import { ArrowRight } from 'lucide-react';

function getFirebaseAuthErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code: unknown }).code);
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return 'Email ou senha incorretos.';
      case 'auth/email-already-in-use':
        return 'Este email já está registado.';
      case 'auth/weak-password':
        return 'A senha deve ter pelo menos 6 caracteres.';
      case 'auth/invalid-email':
        return 'Formato de email inválido.';
      case 'auth/too-many-requests':
        return 'Muitas tentativas seguidas. Tenta novamente dentro de instantes.';
      default:
        break;
    }
  }
  if (err instanceof Error) return err.message;
  return 'Erro inesperado ao autenticar.';
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await AuthService.login(email, password);
        navigate('/clips');
      } else {
        if (!name.trim()) {
          setError('O nome é obrigatório');
          setLoading(false);
          return;
        }

        await AuthService.register(email, password, name, username || undefined);
        navigate('/clips');
      }
    } catch (err: unknown) {
      setError(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center text-white px-4 selection:bg-red-600/30">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-red-600 tracking-tighter">
            BAZAR <span className="text-white">TV</span>
          </h1>
          <p className="text-[10px] text-zinc-500 mt-1 uppercase tracking-[0.2em] font-mono">
            Rede Social de Criadores • Cabinda
          </p>
        </div>

        <form
          onSubmit={handleAuth}
          className="bg-[#121214] border border-white/10 p-8 rounded-3xl shadow-2xl space-y-4"
        >
          <h2 className="text-xl font-bold tracking-tight">
            {isLogin ? 'Bem-vindo de volta' : 'Criar Perfil Social'}
          </h2>

          {!isLogin && (
            <>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Nome Completo
                </label>
                <input
                  required
                  className="w-full p-3 bg-zinc-900 border border-white/10 rounded-xl text-xs outline-none focus:border-red-600 transition-colors"
                  placeholder="Ex: Delfino Bungo"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
                  Username (handle)
                </label>
                <input
                  className="w-full p-3 bg-zinc-900 border border-white/10 rounded-xl text-xs outline-none focus:border-red-600 transition-colors font-mono"
                  placeholder="ex: delfino_tv"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              className="w-full p-3 bg-zinc-900 border border-white/10 rounded-xl text-xs outline-none focus:border-red-600 transition-colors"
              placeholder="exemplo@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">
              Senha
            </label>
            <input
              type="password"
              required
              minLength={6}
              className="w-full p-3 bg-zinc-900 border border-white/10 rounded-xl text-xs outline-none focus:border-red-600 transition-colors"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-500 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(220,38,38,0.4)] flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? 'A processar...' : isLogin ? 'Entrar no Bazar' : 'Registar Perfil'}
            {!loading && <ArrowRight size={14} />}
          </button>

          <div className="text-center pt-2">
            <span
              className="text-xs text-zinc-400 hover:text-white cursor-pointer transition-colors"
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
            >
              {isLogin ? 'Não tens conta? Criar agora' : 'Já tens conta? Fazer login'}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}