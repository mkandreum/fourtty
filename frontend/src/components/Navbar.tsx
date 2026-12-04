import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Bell, Sun, Moon, LogOut, UserPlus, MessageCircle, X, Home, Image as ImageIcon, User, Plus, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useSocket } from '../contexts/SocketContext';
import PhotoUploadModal from './PhotoUploadModal';
import Invitations from './Invitations';
import api from '../api';
import { LiquidBadge, LiquidSheet, showIsland, useFan } from './LiquidUI';
import { ACCENT, glassFor, icons } from '../liquid';
import { Avatar, timeAgo } from './ui';

type Panel = 'invitations' | 'notifications' | null;
type Tab = 'home' | 'photos' | 'people' | 'messages' | 'notifications' | 'profile' | null;

const NOTIF_ICON: Record<string, string> = {
    message: icons.chat, friendship: icons.users, friendship_accepted: icons.users,
    like: icons.heart, comment_post: icons.comment, comment_photo: icons.comment,
    tag_photo: icons.tag, tag_post: icons.tag,
};

const TITLES: Record<string, string> = {
    home: 'Inicio', photos: 'Fotos', people: 'Gente', messages: 'Mensajes', profile: 'Perfil',
};

const useIsMobile = () => {
    const query = '(max-width: 1023px)';
    const [mobile, setMobile] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const onChange = () => setMobile(mq.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);
    return mobile;
};

/** Botón de la barra inferior: el fondo activo viaja con muelle entre pestañas. */
const NavButton: React.FC<{ label: string; active: boolean; onClick: () => void; children: React.ReactNode }> = ({ label, active, onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        title={label}
        className={`ft-nav-btn ${active ? 'ft-nav-btn-on' : ''}`}
    >
        {active && (
            <motion.span
                layoutId="ft-nav-active"
                className="ft-nav-active"
                transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
            />
        )}
        <span className="ft-nav-ico">{children}</span>
    </button>
);

const Navbar: React.FC = () => {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { socket } = useSocket();
    const navigate = useNavigate();
    const location = useLocation();
    const isMobile = useIsMobile();

    const [unreadNotifs, setUnreadNotifs] = useState(0);
    const [unreadMessages, setUnreadMessages] = useState(0);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [panel, setPanel] = useState<Panel>(null);
    const [topHidden, setTopHidden] = useState(false);

    const bottomNavRef = useRef<HTMLElement>(null);
    const plusRef = useRef<HTMLButtonElement>(null);
    const sidePlusRef = useRef<HTMLButtonElement>(null);
    const notifClickRef = useRef<(n: any) => void>(() => undefined);

    const loadUnreadMessages = useCallback(async () => {
        try {
            const res = await api.get('/messages/conversations');
            setUnreadMessages(res.data.conversations.reduce((n: number, c: any) => n + (c.unreadCount || 0), 0));
        } catch { /* sin conexión: se reintenta con el siguiente aviso */ }
    }, []);

    useEffect(() => {
        if (!user) return;
        (async () => {
            try {
                const res = await api.get('/notifications');
                setNotifications(res.data.notifications);
                setUnreadNotifs(res.data.unreadCount ?? res.data.notifications.filter((n: any) => !n.read).length);
            } catch (e) {
                console.error(e);
            }
        })();
        loadUnreadMessages();

        if (!socket) return;
        const handleNewNotif = (notification: any) => {
            setNotifications(prev => [notification, ...prev]);
            setUnreadNotifs(prev => prev + 1);
            if (notification?.type === 'message') loadUnreadMessages();
            // Aviso en directo en la isla de cristal; al tocarla se abre la notificación
            if (notification?.content) {
                showIsland({
                    title: notification.type === 'message' ? 'Nuevo mensaje' : 'Fourtty',
                    text: notification.content,
                    icon: NOTIF_ICON[notification.type] || icons.bell,
                    accent: ACCENT.dark,
                    onTap: () => notifClickRef.current(notification),
                });
            }
        };
        const onRead = () => loadUnreadMessages();
        socket.on('notification', handleNewNotif);
        socket.on('messages_read', onRead);
        return () => {
            socket.off('notification', handleNewNotif);
            socket.off('messages_read', onRead);
        };
    }, [user, socket, loadUnreadMessages]);

    // Al abrir la página de mensajes, el contador se actualiza al volver
    useEffect(() => { if (location.pathname !== '/messages') loadUnreadMessages(); }, [location.pathname, loadUnreadMessages]);

    const closePanel = useCallback(() => setPanel(null), []);
    const togglePanel = useCallback((p: Exclude<Panel, null>) => setPanel(cur => (cur === p ? null : p)), []);
    const pickPhoto = () => document.getElementById('nav-photo-upload')?.click();

    /* Barra inferior: cristal líquido de LiquidUI */
    useEffect(() => {
        const LB = (window as any).LiquidBar;
        if (!LB || !bottomNavRef.current) return;
        const off = LB.liquidGlass(bottomNavRef.current, glassFor(theme), { radius: null });
        return () => off();
    }, [theme, !!user, isMobile]);

    // Mantener pulsado el «+»: abanico con lo que se puede publicar (un toque sube una foto)
    const fanItems = [
        { label: 'Foto', icon: icons.camera, onSelect: () => pickPhoto() },
        {
            label: 'Estado', icon: icons.status, onSelect: () => {
                setPanel(null);
                navigate('/');
                setTimeout(() => document.getElementById('composer-input')?.focus(), 350);
            }
        },
        { label: 'Invitar', icon: icons.invite, onSelect: () => setPanel('invitations') },
    ];
    useFan(plusRef, fanItems, { angles: [215, 325], radius: 96, glass: glassFor(theme) }, [theme, !!user, isMobile]);

    /* La barra superior del móvil se esconde al bajar y vuelve al subir */
    useEffect(() => {
        let lastY = window.scrollY;
        let run = 0;
        let ticking = false;
        const onScroll = () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                const y = window.scrollY;
                const dy = y - lastY;
                lastY = y;
                if (y < 60) { setTopHidden(false); run = 0; }
                else {
                    run = Math.sign(dy) === Math.sign(run) ? run + dy : dy;
                    if (run > 50) setTopHidden(true);
                    else if (run < -8) setTopHidden(false);
                }
                ticking = false;
            });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => { setTopHidden(false); setPanel(null); }, [location.pathname]);

    // Otros componentes pueden abrir un panel (p. ej. «Ver todas» del muro)
    useEffect(() => {
        const open = (e: Event) => {
            const d = (e as CustomEvent<string>).detail;
            if (d === 'messages') navigate('/messages');
            else setPanel(d as Panel);
        };
        window.addEventListener('fourtty:open-panel', open);
        return () => window.removeEventListener('fourtty:open-panel', open);
    }, [navigate]);

    useEffect(() => {
        if (!panel) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [panel]);

    const handleNotificationClick = async (notif: any) => {
        try {
            await api.delete(`/notifications/${notif.id}`);
            setNotifications(prev => prev.filter(n => n.id !== notif.id));
            setUnreadNotifs(prev => Math.max(0, prev - (notif.read ? 0 : 1)));
        } catch (e) {
            console.error(e);
        }
        closePanel();
        try {
            if (['comment_photo', 'tag_photo'].includes(notif.type)) {
                const photoRes = await api.get(`/photos/${notif.relatedId}`);
                navigate(`/profile/photos/${photoRes.data.photo.userId}`);
            } else if (['comment_post', 'tag_post', 'status_post', 'video_post', 'photo_post', 'like'].includes(notif.type)) {
                navigate('/');
            } else if (notif.type === 'message') {
                navigate('/messages');
            } else if (notif.type === 'friendship_accepted' && notif.relatedUserId) {
                navigate(`/profile/${notif.relatedUserId}`);
            } else if (notif.type === 'friendship') {
                navigate(notif.relatedUserId ? `/profile/${notif.relatedUserId}` : '/people');
            } else {
                navigate('/');
            }
        } catch (error) {
            console.error('Error handling notification click:', error);
            navigate('/');
        }
    };
    notifClickRef.current = handleNotificationClick;

    if (!user) return null;

    const path = location.pathname;
    const routeTab: Tab =
        path.startsWith('/profile/photos') ? 'photos'
            : path.startsWith('/profile') ? 'profile'
                : path.startsWith('/people') ? 'people'
                    : path === '/messages' ? 'messages'
                        : path === '/' ? 'home' : null;
    const activeTab: Tab = panel === 'notifications' ? 'notifications' : routeTab;

    const go = (to: string) => {
        setPanel(null);
        if (to !== path) navigate(to);
        else window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const markAllRead = async () => {
        await api.put('/notifications/read-all');
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadNotifs(0);
    };

    /* Lista de avisos (igual en hoja y en panel) */
    const notificationsBody = (
        <div className="flex flex-col min-h-0">
            {notifications.length === 0 ? (
                <p className="meta text-center py-10">No tienes avisos.</p>
            ) : (
                <ul className="flex flex-col overflow-y-auto overscroll-contain -mx-2">
                    {notifications.map((notif) => (
                        <li key={notif.id}>
                            <button type="button" className="row items-start" onClick={() => handleNotificationClick(notif)}>
                                <Avatar src={notif.relatedUser?.avatar} name={notif.content?.split(' ')[0]} size={40} />
                                <span className="min-w-0 flex-1">
                                    <span className={`block text-[14px] leading-snug ${notif.read ? 'text-[var(--muted)]' : 'text-[var(--text)] font-medium'}`}>{notif.content}</span>
                                    <span className="block meta mt-0.5">{timeAgo(notif.createdAt)}</span>
                                </span>
                                {!notif.read && <span className="mt-2 w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" aria-label="Sin leer" />}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {unreadNotifs > 0 && (
                <button onClick={markAllRead} className="btn btn-ghost btn-sm self-center mt-3">Marcar todo como leído</button>
            )}
        </div>
    );

    const desktopPanel = (title: string, body: React.ReactNode) => (
        <motion.div
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', damping: 30, stiffness: 420 }}
            className="fixed z-[60] top-4 bottom-4 left-[260px] xl:left-[284px] w-[380px] max-w-[calc(100vw-300px)] flex"
            role="dialog"
            aria-label={title}
        >
            <div className="card flex flex-col w-full p-5 shadow-[0_24px_60px_rgba(23,18,26,0.18)]">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>
                    <button onClick={closePanel} aria-label="Cerrar" className="icon-btn"><X size={20} /></button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto">{body}</div>
            </div>
        </motion.div>
    );

    const sideLink = (tab: Tab, label: string, icon: React.ReactNode, onClick: () => void, count = 0) => (
        <button type="button" className="ft-side-link" aria-current={activeTab === tab ? 'page' : undefined} onClick={onClick}>
            {icon}
            <span>{label}</span>
            {count > 0 && <span className="count">{count > 99 ? '99+' : count}</span>}
        </button>
    );

    const sheetGlass = glassFor(theme);

    return (
        <>
            <input
                type="file"
                id="nav-photo-upload"
                className="hidden"
                accept="image/*"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setSelectedFile(file);
                    setShowUploadModal(true);
                    e.target.value = '';
                }}
            />

            {/* ESCRITORIO: barra lateral */}
            <aside className="ft-sidebar" aria-label="Navegación principal">
                <button onClick={() => go('/')} className="wordmark text-[28px] px-3 mb-6 text-left" aria-label="Fourtty, inicio">fourtty</button>
                <nav className="flex flex-col gap-1">
                    {sideLink('home', 'Inicio', <Home />, () => go('/'))}
                    {sideLink('photos', 'Fotos', <ImageIcon />, () => go('/profile/photos'))}
                    {sideLink('people', 'Gente', <Users />, () => go('/people'))}
                    {sideLink('messages', 'Mensajes', <MessageCircle />, () => go('/messages'), unreadMessages)}
                    {sideLink('notifications', 'Avisos', <Bell />, () => togglePanel('notifications'), unreadNotifs)}
                    {sideLink('profile', 'Perfil', <User />, () => go('/profile'))}
                </nav>
                <button ref={sidePlusRef} onClick={pickPhoto} className="btn btn-primary btn-block mt-5 min-h-[44px]">
                    <Plus size={18} strokeWidth={2.5} /> Subir foto
                </button>
                <div className="mt-auto flex flex-col gap-1">
                    <button type="button" className="ft-side-link" onClick={() => togglePanel('invitations')} aria-pressed={panel === 'invitations'}>
                        <UserPlus />
                        <span>Invitar</span>
                        <span className="ml-auto meta tabular">{user.invitationsCount ?? 0}</span>
                    </button>
                    <button type="button" className="ft-side-link" onClick={toggleTheme}>
                        {theme === 'light' ? <Moon /> : <Sun />}
                        <span>{theme === 'light' ? 'Modo oscuro' : 'Modo claro'}</span>
                    </button>
                    <div className="flex items-center gap-3 mt-3 pt-4 border-t border-[var(--border)] px-1">
                        <Avatar src={user.avatar} name={user.name} lastName={user.lastName} size={36} onClick={() => go('/profile')} />
                        <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold truncate">{user.name} {user.lastName}</p>
                            <p className="meta truncate">{user.email}</p>
                        </div>
                        <button onClick={logout} className="icon-btn" aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={18} /></button>
                    </div>
                </div>
            </aside>

            {/* MÓVIL: barra superior con el nombre de la pantalla */}
            <header className={`ft-topbar ${topHidden ? 'ft-topbar-hidden' : ''}`}>
                <div className="h-14 flex items-center gap-1 px-4 max-w-[720px] mx-auto">
                    <p className="text-[20px] font-bold tracking-[-0.02em] flex-1 truncate" aria-hidden="true">{activeTab && activeTab !== 'notifications' ? TITLES[activeTab] : 'Fourtty'}</p>
                    <button onClick={() => go('/people')} className="icon-btn" aria-label="Buscar gente"><Search size={21} /></button>
                    <button onClick={() => togglePanel('invitations')} className={`icon-btn ${panel === 'invitations' ? 'is-on' : ''}`} aria-label="Invitar"><UserPlus size={21} /></button>
                    <button onClick={toggleTheme} className="icon-btn" aria-label={theme === 'light' ? 'Modo oscuro' : 'Modo claro'}>
                        {theme === 'light' ? <Moon size={21} /> : <Sun size={21} />}
                    </button>
                    <button onClick={logout} className="icon-btn" aria-label="Cerrar sesión"><LogOut size={20} /></button>
                </div>
            </header>

            {/* MÓVIL: la barra inferior original de Fourtty, con cristal líquido */}
            {isMobile && (
                <div className="ft-dock">
                    <nav ref={bottomNavRef} aria-label="Navegación principal" className="ft-nav">
                        <div className="ft-nav-group">
                            <NavButton label="Inicio" active={activeTab === 'home'} onClick={() => go('/')}><Home /></NavButton>
                            <NavButton label="Fotos" active={activeTab === 'photos'} onClick={() => go('/profile/photos')}><ImageIcon /></NavButton>
                            <button
                                ref={plusRef}
                                type="button"
                                onClick={pickPhoto}
                                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                                className="ft-nav-plus"
                                aria-label="Subir foto (mantén pulsado para más opciones)"
                            >
                                <Plus strokeWidth={2.6} />
                            </button>
                        </div>
                        <button type="button" onClick={() => go('/')} className="ft-nav-logo" aria-label="Fourtty, inicio">
                            <span className="wordmark">fourtty</span>
                        </button>
                        <div className="ft-nav-group">
                            <NavButton label="Avisos" active={activeTab === 'notifications'} onClick={() => togglePanel('notifications')}>
                                <span className="relative inline-flex">
                                    <Bell />
                                    <LiquidBadge value={unreadNotifs} color="#e5484d" max={99} className="ft-nav-badge" />
                                </span>
                            </NavButton>
                            <NavButton label="Perfil" active={activeTab === 'profile'} onClick={() => go('/profile')}><User /></NavButton>
                            <NavButton label="Mensajes" active={activeTab === 'messages'} onClick={() => go('/messages')}>
                                <span className="relative inline-flex">
                                    <MessageCircle />
                                    <LiquidBadge value={unreadMessages} color="#e5484d" max={99} className="ft-nav-badge" />
                                </span>
                            </NavButton>
                        </div>
                    </nav>
                </div>
            )}

            {/* Paneles: hojas de cristal en el móvil, tarjetas flotantes en escritorio */}
            {isMobile ? (
                <>
                    <LiquidSheet open={panel === 'notifications'} onClose={closePanel} title="Avisos" detents={[0.62, 0.92]} glass={sheetGlass}>
                        <div className="px-4 pb-8">{notificationsBody}</div>
                    </LiquidSheet>
                    <LiquidSheet open={panel === 'invitations'} onClose={closePanel} title="Invitaciones" detents={[0.62, 0.92]} glass={sheetGlass}>
                        <div className="px-4 pb-8"><div className="card p-4"><Invitations compact /></div></div>
                    </LiquidSheet>
                </>
            ) : (
                <AnimatePresence>
                    {panel === 'notifications' && desktopPanel('Avisos', notificationsBody)}
                    {panel === 'invitations' && desktopPanel('Invitaciones', <Invitations compact />)}
                </AnimatePresence>
            )}

            <AnimatePresence>
                {showUploadModal && selectedFile && (
                    <PhotoUploadModal
                        file={selectedFile}
                        onClose={() => {
                            setShowUploadModal(false);
                            setSelectedFile(null);
                        }}
                        onSuccess={() => window.dispatchEvent(new CustomEvent('fourtty:refresh-feed'))}
                    />
                )}
            </AnimatePresence>
        </>
    );
};

export default Navbar;
