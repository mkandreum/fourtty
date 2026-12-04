import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MessageCircle, Search } from 'lucide-react';
import api from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { User } from '../types';
import { ChatWindow } from './ChatBar';
import { Avatar, EmptyState, timeAgo } from './ui';

type Conversation = { user: User; lastMessage: any; unreadCount: number };

/**
 * Mensajes: la lista de conversaciones y la conversación abierta.
 * Escritorio: dos paneles. Móvil: la lista, y al elegir, la conversación a pantalla completa.
 */
const Inbox: React.FC = () => {
    const { user } = useAuth();
    const { socket } = useSocket();
    const location = useLocation();
    const navigate = useNavigate();
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [friends, setFriends] = useState<User[]>([]);
    const [online, setOnline] = useState<number[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [active, setActive] = useState<User | null>((location.state as any)?.chatWith || null);
    const [q, setQ] = useState('');

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const [c, f] = await Promise.all([api.get('/messages/conversations'), api.get(`/users/${user.id}/friends`)]);
            setConversations(c.data.conversations.map((x: any) => ({ ...x, user: x.user || x.otherUser })));
            setFriends(f.data.friends);
        } catch (e) {
            console.error('Error fetching conversations:', e);
        } finally {
            setIsLoading(false);
        }
    }, [user]);

    useEffect(() => { load(); }, [load]);

    // En escritorio no se deja el panel vacío: se abre la conversación más reciente
    useEffect(() => {
        if (!active && conversations.length > 0 && window.matchMedia('(min-width: 1024px)').matches) {
            setActive(conversations[0].user);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [conversations.length]);

    // Abrir la conversación pedida desde un perfil o desde «Amigos»
    useEffect(() => {
        const wanted = (location.state as any)?.chatWith;
        if (wanted) {
            setActive(wanted);
            navigate(location.pathname, { replace: true, state: null });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state]);

    useEffect(() => {
        if (!socket) return;
        const refresh = () => load();
        const onOnline = (ids: number[]) => setOnline(ids);
        socket.on('new_message', refresh);
        socket.on('message_sent', refresh);
        socket.on('online_users', onOnline);
        socket.emit('get_online_users');
        return () => {
            socket.off('new_message', refresh);
            socket.off('message_sent', refresh);
            socket.off('online_users', onOnline);
        };
    }, [socket, load]);

    const open = (u: User) => {
        setActive(u);
        setConversations(prev => prev.map(c => (c.user.id === u.id ? { ...c, unreadCount: 0 } : c)));
    };

    const term = q.trim().toLowerCase();
    const match = (u: User) => `${u.name} ${u.lastName || ''}`.toLowerCase().includes(term);
    const withChat = new Set(conversations.map(c => c.user.id));
    const convs = conversations.filter(c => match(c.user));
    const newChats = friends.filter(f => !withChat.has(f.id) && match(f));

    const list = (
        <div className="flex flex-col h-full min-h-0">
            <div className="px-4 pt-4 pb-3 shrink-0">
                <h1 className="sr-only lg:not-sr-only text-[26px] font-bold tracking-[-0.03em] mb-3">Mensajes</h1>
                <div className="search">
                    <Search />
                    <label htmlFor="inbox-search" className="sr-only">Buscar en mensajes</label>
                    <input id="inbox-search" type="search" className="field" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} />
                </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3">
                {isLoading ? (
                    [0, 1, 2].map(i => <div key={i} className="flex items-center gap-3 p-3"><div className="ft-skeleton w-12 h-12 !rounded-full" /><div className="flex-1"><div className="ft-skeleton h-3.5 w-1/3" /><div className="ft-skeleton h-3 w-2/3 mt-2" /></div></div>)
                ) : (
                    <>
                        {convs.length === 0 && newChats.length === 0 && (
                            <EmptyState icon={<MessageCircle size={28} />} title={term ? 'Nadie con ese nombre' : 'Aún no tienes mensajes'} text={term ? undefined : 'Cuando tengas amigos, podrás escribirles desde aquí.'} />
                        )}
                        <ul>
                            {convs.map(c => {
                                const isActive = active?.id === c.user.id;
                                const mine = c.lastMessage?.senderId === user?.id;
                                return (
                                    <li key={c.user.id}>
                                        <button className={`row ${isActive ? '!bg-[var(--accent-soft)]' : ''}`} onClick={() => open(c.user)} aria-current={isActive ? 'true' : undefined}>
                                            <Avatar src={c.user.avatar} name={c.user.name} lastName={c.user.lastName} size={48} online={online.includes(c.user.id)} />
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-baseline justify-between gap-2">
                                                    <span className={`text-[15px] truncate ${c.unreadCount ? 'font-bold' : 'font-semibold'}`}>{c.user.name} {c.user.lastName}</span>
                                                    {c.lastMessage && <span className="meta shrink-0 text-[12px]">{timeAgo(c.lastMessage.createdAt)}</span>}
                                                </span>
                                                <span className="flex items-center justify-between gap-2">
                                                    <span className={`text-[14px] truncate ${c.unreadCount ? 'text-[var(--text)] font-medium' : 'text-[var(--muted)]'}`}>
                                                        {mine ? 'Tú: ' : ''}{c.lastMessage?.content}
                                                    </span>
                                                    {c.unreadCount > 0 && <span className="count shrink-0">{c.unreadCount}</span>}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                        {newChats.length > 0 && (
                            <>
                                <p className="text-[13px] font-semibold text-[var(--muted)] px-3 pt-4 pb-1">Empieza a hablar con</p>
                                <ul>
                                    {newChats.map(f => (
                                        <li key={f.id}>
                                            <button className={`row ${active?.id === f.id ? '!bg-[var(--accent-soft)]' : ''}`} onClick={() => open(f)}>
                                                <Avatar src={f.avatar} name={f.name} lastName={f.lastName} size={40} online={online.includes(f.id)} />
                                                <span className="text-[15px] font-medium truncate">{f.name} {f.lastName}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    );

    return (
        <div className="lg:bg-[var(--surface)] lg:border lg:border-[var(--border)] lg:rounded-[var(--radius-card)] lg:overflow-hidden lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:h-[calc(100dvh-64px)] -mx-4 sm:-mx-6 lg:mx-0">
            {/* Lista: siempre en escritorio; en el móvil, solo si no hay conversación abierta */}
            <section className={`${active ? 'hidden lg:flex' : 'flex'} flex-col min-h-0 lg:border-r lg:border-[var(--border)]`} aria-label="Conversaciones">
                {list}
            </section>

            {/* Conversación */}
            <section
                className={`${active ? 'flex' : 'hidden lg:flex'} flex-col min-h-0 bg-[var(--surface)] fixed inset-x-0 z-[45] lg:static lg:z-auto`}
                style={active ? { top: 'calc(env(safe-area-inset-top, 0px) + 56px)', bottom: 'calc(env(safe-area-inset-bottom, 0px) + clamp(76px, 22vw, 96px))' } : undefined}
                aria-label="Conversación"
            >
                {active && user ? (
                    <ChatWindow key={active.id} friend={active} currentUser={user} isOnline={online.includes(active.id)} onClose={() => { setActive(null); load(); }} />
                ) : (
                    <div className="m-auto">
                        <EmptyState icon={<MessageCircle size={32} />} title="Elige una conversación" text="O empieza una nueva con cualquiera de tus amigos." />
                    </div>
                )}
            </section>
        </div>
    );
};

export default Inbox;
