import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp, query, orderBy } from 'firebase/firestore';
import { Users, Search, Trash2, Key, Activity, Award, Ban, Sun, Moon, MessageSquare, CheckCircle2, Clock, Send, ShieldAlert } from 'lucide-react';
import { db } from '../../../shared/services/firebase';

interface UserData {
  id: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  isVerified?: boolean;
  profileImage?: string;
  joinedAt?: any;
}

interface SupportTicket {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  subject: string;
  message: string;
  status: 'pending' | 'resolved' | 'in_progress';
  createdAt?: any;
  adminReply?: string;
}

export default function CommunityMaster() {
  const [activeTab, setActiveTab] = useState<'users' | 'support'>('users');
  const [users, setUsers] = useState<UserData[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Resposta rápida de suporte
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const [localLight, setLocalLight] = useState<boolean>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  });
  const l = localLight;

  // Ouvinte de Utilizadores & Tickets de Suporte
  useEffect(() => {
    setLoading(true);
    const unsubUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      const usersList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as UserData[];
      setUsers(usersList);
      setLoading(false);
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Erro ao ouvir utilizadores:', err.message);
      }
      setLoading(false);
    });

    const qTickets = query(collection(db, "community_support_tickets"), orderBy("createdAt", "desc"));
    const unsubTickets = onSnapshot(qTickets, (snapshot) => {
      const ticketsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SupportTicket[];
      setTickets(ticketsList);
    }, () => {
      // Fallback caso coleção ainda não exista no firestore
      setTickets([]);
    });

    return () => {
      unsubUsers();
      unsubTickets();
    };
  }, []);

  const logSystemAction = async (type: 'success' | 'warning' | 'error' | 'gateway', message: string) => {
    try { await addDoc(collection(db, 'system_logs'), { type, message, timestamp: serverTimestamp(), origin: 'Community_Master' }); } catch (e) {}
  };

  const handleToggleVerify = async (userId: string, currentVerify: boolean = false, email: string) => {
    const nextVerify = !currentVerify;
    if (window.confirm(`VERIFICAÇÃO: ${nextVerify ? 'Atribuir' : 'Remover'} Selo Azul (Verificado) de ${email}?`)) {
      try {
        await updateDoc(doc(db, "users", userId), { isVerified: nextVerify });
        await logSystemAction('gateway', `Selo Azul ${nextVerify ? 'Concedido' : 'Revogado'}: ${email}`);
      } catch (error) { alert("Erro ao atualizar selo."); }
    }
  };

  const handleToggleSuspend = async (userId: string, currentStatus: string = 'active', email: string) => {
    const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    if (window.confirm(`MODERAÇÃO: ${nextStatus === 'suspended' ? 'Suspender' : 'Reativar'} acesso de ${email} na comunidade?`)) {
      try {
        await updateDoc(doc(db, "users", userId), { status: nextStatus });
        await logSystemAction('warning', `Status Comunitário alterado: ${email} agora está ${nextStatus.toUpperCase()}`);
      } catch (error) { console.error(error); }
    }
  };

  const handleToggleRole = async (userId: string, currentRole: string, email: string) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (window.confirm(`SEGURANÇA: Mudar o cargo staff de ${email} para ${newRole.toUpperCase()}?`)) {
      try {
        await updateDoc(doc(db, "users", userId), { role: newRole });
        await logSystemAction('warning', `Staff Clearance alterado: ${email} é ${newRole.toUpperCase()}`);
      } catch (error) { console.error(error); }
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    if (window.confirm(`OPERAÇÃO DESTRUTIVA: Eliminar permanentemente ${email} e dados da comunidade?`)) {
      try {
        await deleteDoc(doc(db, "users", userId));
        await logSystemAction('error', `Data Purge Social: Utilizador ${email} apagado da DB.`);
      } catch (error) { console.error(error); }
    }
  };

  const handleReplyTicket = async (ticketId: string) => {
    const text = replyText[ticketId];
    if (!text || !text.trim()) return;
    setReplyingId(ticketId);
    try {
      await updateDoc(doc(db, "community_support_tickets", ticketId), {
        adminReply: text.trim(),
        status: 'resolved',
        resolvedAt: serverTimestamp()
      });
      setReplyText(prev => ({ ...prev, [ticketId]: '' }));
      await logSystemAction('success', `Suporte Comunitário: Ticket ${ticketId} atendido e resolvido.`);
    } catch (e) {
      alert("Erro ao enviar resposta ao utilizador.");
    } finally {
      setReplyingId(null);
    }
  };

  const filteredUsers = users.filter(user => {
    const emailMatch = (user.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const nameMatch = (user.name || '').toLowerCase().includes(searchTerm.toLowerCase());
    return emailMatch || nameMatch;
  });

  return (
    <div className={`p-4 md:p-8 min-h-screen w-full font-sans transition-colors duration-300 ${
      l ? 'bg-[#f4f1ea] text-stone-900 selection:bg-blue-600/20' : 'bg-[#050505] text-zinc-200 selection:bg-blue-500/30'
    }`}>
      <div className="max-w-7xl mx-auto">
        
        {/* CABEÇALHO */}
        <header className={`flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 pb-6 border-b transition-colors ${
          l ? 'border-stone-300' : 'border-zinc-900'
        }`}>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shadow-md ${
              l ? 'bg-blue-700 text-white border-blue-600' : 'bg-blue-600/20 text-blue-500 border-blue-500/50 shadow-[0_0_25px_rgba(37,99,235,0.2)]'
            }`}>
              <Users size={24} />
            </div>
            <div>
              <h1 className={`text-3xl font-black italic tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>
                COMMUNITY <span className="text-blue-500">MASTER</span>
              </h1>
              <p className={`text-[10px] font-mono font-bold uppercase tracking-widest mt-1 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>
                Moderação, Identidade & Atendimento de Utilizadores v6.0
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <button
              type="button"
              onClick={() => setLocalLight(!l)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border transition-all ${
                l ? 'bg-amber-200/60 border-amber-400 text-amber-900 shadow-inner' : 'bg-zinc-900 border-zinc-700 text-amber-400 hover:border-zinc-500'
              }`}
            >
              {l ? <Sun size={15} className="text-amber-600" /> : <Moon size={15} />}
              {l ? 'Luz Dia' : 'Luz Noite'}
            </button>
          </div>
        </header>

        {/* ABAS DE NAVEGAÇÃO INTERNA: UTILIZADORES / ATENDIMENTO */}
        <div className="flex gap-3 mb-8">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 border ${
              activeTab === 'users'
                ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/30'
                : l ? 'bg-white border-stone-300 text-stone-600 hover:bg-stone-100' : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            <Users size={16} /> Gestão de Utilizadores ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('support')}
            className={`px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 border relative ${
              activeTab === 'support'
                ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/30'
                : l ? 'bg-white border-stone-300 text-stone-600 hover:bg-stone-100' : 'bg-zinc-900/40 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            <MessageSquare size={16} /> Atendimento & Suporte
            {tickets.filter(t => t.status === 'pending').length > 0 && (
              <span className="ml-1 bg-red-600 text-white px-2 py-0.5 rounded-full text-[9px] font-black animate-pulse">
                {tickets.filter(t => t.status === 'pending').length} pendentes
              </span>
            )}
          </button>
        </div>

        {/* CONTEÚDO DA ABA 1: UTILIZADORES */}
        {activeTab === 'users' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* MÉTRICAS SOCIAIS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${
                l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'
              }`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">População Global</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{users.length}</p>
                </div>
                <div className={`p-3 rounded-2xl border ${l ? 'bg-stone-100 border-stone-300 text-stone-600' : 'bg-zinc-800/50 border-zinc-700 text-zinc-400'}`}><Users/></div>
              </div>

              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${
                l ? 'bg-white border-blue-300' : 'bg-zinc-900/20 border-blue-500/25'
              }`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-500 mb-1">Contas Verificadas (Selo)</p>
                  <p className="text-4xl font-black text-blue-500 tracking-tighter">{users.filter(u => u.isVerified).length}</p>
                </div>
                <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-500/25"><Award className="text-blue-500"/></div>
              </div>

              <div className={`p-6 rounded-[2rem] border flex justify-between items-center shadow-lg ${
                l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'
              }`}>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-1">Staff / Admins</p>
                  <p className={`text-4xl font-black tracking-tighter ${l ? 'text-stone-900' : 'text-white'}`}>{users.filter(u => u.role === 'admin').length}</p>
                </div>
                <div className={`p-3 rounded-2xl border ${l ? 'bg-stone-100 border-stone-300 text-stone-600' : 'bg-zinc-800/50 border-zinc-700 text-zinc-400'}`}><Key/></div>
              </div>
            </div>

            {/* TABELA DE IDENTIDADE SOCIAL */}
            <div className={`border rounded-[2rem] overflow-hidden shadow-2xl ${l ? 'bg-white border-stone-300' : 'bg-black border-zinc-800'}`}>
              <div className={`p-6 border-b flex flex-col sm:flex-row justify-between items-center gap-4 ${
                l ? 'bg-stone-100/60 border-stone-300' : 'bg-zinc-900/40 border-zinc-800'
              }`}>
                <h3 className={`font-bold text-sm uppercase tracking-widest ${l ? 'text-stone-800' : 'text-zinc-300'}`}>Controlo de Identidade & Comunidade</h3>
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-4 top-3.5 text-zinc-500" size={16} />
                  <input 
                    type="text" placeholder="Procurar criador/utilizador..." 
                    className={`w-full border pl-11 pr-4 py-3 rounded-xl text-xs outline-none transition-all font-mono shadow-inner ${
                      l ? 'bg-stone-50 border-stone-300 text-stone-900 focus:border-blue-600' : 'bg-black border-zinc-800 text-white focus:border-blue-500'
                    }`}
                    value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className={`text-[10px] uppercase font-black tracking-widest border-b ${
                    l ? 'bg-stone-100 text-stone-500 border-stone-300' : 'bg-zinc-900/80 text-zinc-500 border-zinc-800'
                  }`}>
                    <tr>
                      <th className="px-6 py-5">Identidade / Perfil</th>
                      <th className="px-6 py-5 text-center">Clearance (Cargo)</th>
                      <th className="px-6 py-5 text-center">Status Comunidade</th>
                      <th className="px-6 py-5 text-right">Moderação (Ações)</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${l ? 'divide-stone-200' : 'divide-zinc-900/50'}`}>
                    {loading ? (
                      <tr><td colSpan={4} className="p-10 text-center"><Activity className="animate-pulse mx-auto text-zinc-600" size={32}/></td></tr>
                    ) : filteredUsers.map((u) => (
                      <tr key={u.id} className={`transition-colors group ${l ? 'hover:bg-stone-50' : 'hover:bg-zinc-900/30'}`}>
                        <td className="px-6 py-4 flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border shrink-0 ${
                            l ? 'bg-stone-200 text-stone-800 border-stone-300' : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                          }`}>
                            {u.profileImage ? <img src={u.profileImage} className="w-full h-full object-cover rounded-full" alt="perfil"/> : (u.name || u.email || "?").charAt(0).toUpperCase()}
                          </div>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className={`font-bold text-xs tracking-tight ${l ? 'text-stone-900' : 'text-white'}`}>{u.name || "Sem Nome Registado"}</span>
                              {u.isVerified && <Award size={14} className="text-blue-500 shrink-0" />}
                            </div>
                            <span className="text-[10px] text-zinc-500 font-mono mt-0.5">{u.email}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-center">
                          <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-md border ${
                            u.role === 'admin' 
                              ? 'bg-purple-500/10 text-purple-500 border-purple-500/30' 
                              : l ? 'bg-stone-100 text-stone-600 border-stone-300' : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                          }`}>
                            {u.role === 'admin' ? 'ADMIN / STAFF' : 'MEMBER'}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-center">
                          {u.status === 'suspended' ? (
                            <span className="text-[9px] text-red-500 font-bold uppercase tracking-widest bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">Suspended</span>
                          ) : (
                            <span className="text-[9px] text-green-500 font-bold uppercase tracking-widest bg-green-500/10 px-3 py-1 rounded-full border border-green-500/20">Active</span>
                          )}
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2 opacity-100 xl:opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => handleToggleVerify(u.id, u.isVerified || false, u.email || '')} 
                              title={u.isVerified ? "Remover Selo Azul" : "Conceder Selo Azul"} 
                              className={`p-2 rounded-xl border transition-all ${
                                u.isVerified 
                                  ? 'bg-blue-600/20 text-blue-500 border-blue-500/50' 
                                  : l ? 'bg-stone-100 hover:bg-stone-200 text-stone-600 border-stone-300' : 'bg-zinc-900 hover:bg-blue-600/20 text-zinc-500 hover:text-blue-400 border-zinc-800'
                              }`}
                            >
                              <Award size={16} />
                            </button>

                            <button 
                              onClick={() => handleToggleSuspend(u.id, u.status || 'active', u.email || '')} 
                              title={u.status === 'suspended' ? "Reativar Conta" : "Suspender Conta"} 
                              className={`p-2 rounded-xl border transition-all ${
                                u.status === 'suspended'
                                  ? 'bg-yellow-600/20 text-yellow-500 border-yellow-500/50'
                                  : l ? 'bg-stone-100 hover:bg-yellow-100 text-stone-600 hover:text-yellow-700 border-stone-300' : 'bg-zinc-900 hover:bg-yellow-600/20 text-zinc-500 hover:text-yellow-500 border-zinc-800'
                              }`}
                            >
                              <Ban size={16} />
                            </button>

                            <button 
                              onClick={() => handleToggleRole(u.id, u.role || 'user', u.email || '')} 
                              title="Promover / Despromover Staff" 
                              className={`p-2 rounded-xl border transition-all ${
                                l ? 'bg-stone-100 hover:bg-purple-100 text-stone-600 hover:text-purple-700 border-stone-300' : 'bg-zinc-900 hover:bg-purple-600/20 text-zinc-500 hover:text-purple-400 border-zinc-800'
                              }`}
                            >
                              <Key size={16} />
                            </button>

                            <button 
                              onClick={() => handleDeleteUser(u.id, u.email || '')} 
                              title="Eliminar (Purge)" 
                              className={`p-2 rounded-xl border transition-all ${
                                l ? 'bg-stone-100 hover:bg-red-100 text-stone-600 hover:text-red-700 border-stone-300' : 'bg-zinc-900 hover:bg-red-900/20 text-zinc-500 hover:text-red-500 border-zinc-800'
                              }`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA 2: ATENDIMENTO / SUPORTE COMUNITÁRIO */}
        {activeTab === 'support' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className={`p-6 rounded-[2rem] border flex items-center justify-between ${
              l ? 'bg-white border-stone-300' : 'bg-zinc-900/30 border-zinc-800'
            }`}>
              <div>
                <h3 className={`font-black text-base uppercase tracking-wider ${l ? 'text-stone-900' : 'text-white'}`}>
                  Fila de Atendimento aos Criadores / Membros
                </h3>
                <p className={`text-xs mt-1 ${l ? 'text-stone-500' : 'text-zinc-400'}`}>
                  Responda a dúvidas de publicação, verificação de selo, denúncias ou suporte técnico direto.
                </p>
              </div>
              <span className="text-xs font-mono font-bold bg-blue-500/10 text-blue-500 border border-blue-500/20 px-3 py-1.5 rounded-full">
                {tickets.length} total de chamados
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {tickets.length === 0 ? (
                <div className={`border-2 border-dashed rounded-[2rem] p-16 text-center ${
                  l ? 'bg-white border-stone-300' : 'bg-zinc-900/20 border-zinc-800'
                }`}>
                  <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-500/60" />
                  <h4 className={`font-bold text-sm uppercase tracking-widest ${l ? 'text-stone-800' : 'text-white'}`}>Fila de Atendimento Limpa</h4>
                  <p className={`text-xs mt-1 ${l ? 'text-stone-500' : 'text-zinc-500'}`}>Não há tickets pendentes de utilizadores no momento.</p>
                </div>
              ) : (
                tickets.map(ticket => (
                  <div key={ticket.id} className={`p-6 rounded-[2rem] border transition-all ${
                    ticket.status === 'pending'
                      ? l ? 'bg-white border-amber-300 shadow-md' : 'bg-zinc-900/50 border-amber-500/40 shadow-lg'
                      : l ? 'bg-stone-50/60 border-stone-200' : 'bg-zinc-900/20 border-zinc-800'
                  }`}>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-black uppercase px-2.5 py-0.5 rounded-full ${
                            ticket.status === 'pending' ? 'bg-amber-500/20 text-amber-500' : 'bg-emerald-500/20 text-emerald-500'
                          }`}>
                            {ticket.status === 'pending' ? 'Pendente' : 'Resolvido'}
                          </span>
                          <span className={`text-xs font-bold ${l ? 'text-stone-900' : 'text-white'}`}>
                            {ticket.userName || 'Membro Anónimo'} ({ticket.userEmail || 'Sem email'})
                          </span>
                        </div>
                        <h4 className={`text-sm font-black mt-1 ${l ? 'text-stone-800' : 'text-zinc-200'}`}>Assunto: {ticket.subject}</h4>
                      </div>
                      <span className={`text-[10px] font-mono flex items-center gap-1 ${l ? 'text-stone-400' : 'text-zinc-500'}`}>
                        <Clock size={12} /> ID: {ticket.id.slice(0, 8)}
                      </span>
                    </div>

                    <p className={`text-xs p-4 rounded-xl border mb-4 font-mono leading-relaxed ${
                      l ? 'bg-stone-100 border-stone-200 text-stone-700' : 'bg-black/40 border-zinc-800 text-zinc-300'
                    }`}>
                      {ticket.message}
                    </p>

                    {ticket.adminReply ? (
                      <div className={`p-4 rounded-xl border-l-4 border-l-blue-500 text-xs space-y-1 ${
                        l ? 'bg-blue-50/60 border-stone-200 text-stone-700' : 'bg-blue-950/20 border-zinc-800 text-zinc-300'
                      }`}>
                        <p className="font-bold text-[10px] uppercase text-blue-500 tracking-wider">Resposta do Staff / Admin:</p>
                        <p className="font-mono">{ticket.adminReply}</p>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2 mt-4">
                        <input
                          type="text"
                          placeholder="Escreva a resposta de atendimento ao utilizador..."
                          value={replyText[ticket.id] || ''}
                          onChange={(e) => setReplyText(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                          className={`flex-1 border rounded-xl px-4 py-2.5 text-xs outline-none font-mono ${
                            l ? 'bg-white border-stone-300 text-stone-900 focus:border-blue-500' : 'bg-black border-zinc-800 text-white focus:border-blue-500'
                          }`}
                        />
                        <button
                          onClick={() => handleReplyTicket(ticket.id)}
                          disabled={replyingId === ticket.id || !(replyText[ticket.id] && replyText[ticket.id].trim())}
                          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md"
                        >
                          <Send size={14} /> Atender & Resolver
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}