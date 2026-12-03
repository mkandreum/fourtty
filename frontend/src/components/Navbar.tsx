import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, Bell, Sun, Moon, LogOut, UserPlus, MessageSquare, X, Tag, Mail, BarChart2, Heart, Home, Image as ImageIcon, User, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useSocket } from '../contexts/SocketContext';
import PhotoUploadModal from './PhotoUploadModal';
import Invitations from './Invitations';
import Inbox from './Inbox';
import api from '../api';
import { LiquidBadge, LiquidSheet, showIsland, useFan } from './LiquidUI';
import { ACCENT, glassFor, icons } from '../liquid';

type Panel = 'invitations' | 'notifications' | 'messages' | null;

const NOTIF_ICON: Record<string, string> = {
    message: icons.chat, friendship: icons.users, friendship_accepted: icons.users,
    like: icons.heart, comment_post: icons.comment, comment_photo: icons.comment,
    tag_photo: icons.tag, tag_post: icons.tag,
};

const useIsMobile = () => {
    const query = '(max-width: 767px)';
    const [mobile, setMobile] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const onChange = () => setMobile(mq.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);
    return mobile;
};

/** Botón de la barra inferior: el fondo activo (degradado de Fourtty) viaja con muelle entre pestañas. */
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

type Tab = 'home' | 'photos' | 'notifications' | 'profile' | 'messages' | null;

const Navbar: React.FC = () => {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { socket } = useSocket();
    const navigate = useNavigate();
    const location = useLocation();
    const isMobile = useIsMobile();

    const [unreadNotifs, setUnreadNotifs] = useState(0);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [panel, setPanel] = useState<Panel>(null);
    const [stats, setStats] = useState({ visits: 0 });
    const [topHidden, setTopHidden] = useState(false);

    const bottomNavRef = useRef<HTMLElement>(null);
    const plusRef = useRef<HTMLButtonElement>(null);
    const topBarRef = useRef<HTMLElement>(null);
    const latest = useRef({ panel, path: location.pathname, navigate });
    latest.current = { panel, path: location.pathname, navigate };
    const notifClickRef = useRef<(n: any) => void>(() => undefined);

    useEffect(() => {
        if (!user) return;

        const fetchData = async () => {
            try {
                const [notifsRes, statsRes] = await Promise.all([
                    api.get('/notifications'),
                    api.get('/stats')
                ]);
                setNotifications(notifsRes.data.notifications);
                setUnreadNotifs(notifsRes.data.unreadCount ?? notifsRes.data.notifications.filter((n: any) => !n.read).length);
                setStats({ visits: statsRes.data.visits });
            } catch (e) {
                console.error(e);
            }
        };
        fetchData();

        if (socket) {
            const handleNewNotif = (notification: any) => {
                setNotifications(prev => [notification, ...prev]);
                setUnreadNotifs(prev => prev + 1);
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
            socket.on('notification', handleNewNotif);
            return () => {
                socket.off('notification', handleNewNotif);
            };
        }
    }, [user, socket]);

    const closeAllModals = useCallback(() => setPanel(null), []);
    const togglePanel = useCallback((p: Exclude<Panel, null>) => setPanel(cur => (cur === p ? null : p)), []);

    const pickPhoto = () => document.getElementById('nav-photo-upload')?.click();

    /* ───── Barra inferior original con cristal líquido (LiquidUI) ───── */
    useEffect(() => {
        const LB = (window as any).LiquidBar;
        if (!LB || !bottomNavRef.current) return;
        const off = LB.liquidGlass(bottomNavRef.current, glassFor(theme), { radius: null });
        return () => off();
    }, [theme, !!user]);

    // Mantener pulsado el «+»: abanico con lo que se puede publicar (un toque sube una foto)
    useFan(plusRef, [
        { label: 'Foto', icon: icons.camera, onSelect: () => pickPhoto() },
        {
            label: 'Estado', icon: icons.status, onSelect: () => {
                setPanel(null);
                navigate('/');
                setTimeout(() => document.getElementById('composer-input')?.focus(), 350);
            }
        },
        { label: 'Invitar', icon: icons.invite, onSelect: () => setPanel('invitations') },
    ], { angles: [215, 325], radius: 96, glass: glassFor(theme) }, [theme, !!user]);

    /* ───── Barra superior: cristal líquido que se esconde al bajar ───── */
    useEffect(() => {
        const LB = (window as any).LiquidBar;
        if (!LB || !topBarRef.current) return;
        const off = LB.liquidGlass(topBarRef.current, glassFor(theme), { radius: null });
        return () => off();
    }, [theme, !!user]);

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

    // Al cambiar de página, la barra superior vuelve a verse
    useEffect(() => { setTopHidden(false); }, [location.pathname]);

    // Otros componentes (p. ej. «Ver las novedades» del muro) pueden abrir un panel
    useEffect(() => {
        const open = (e: Event) => setPanel((e as CustomEvent<Panel>).detail);
        window.addEventListener('fourtty:open-panel', open);
        return () => window.removeEventListener('fourtty:open-panel', open);
    }, []);

    // Escape cierra los paneles de escritorio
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

        closeAllModals();

        try {
            if (['comment_photo', 'tag_photo'].includes(notif.type)) {
                // La galería es la del dueño de la foto (antes se abría la de quien comentaba)
                const photoRes = await api.get(`/photos/${notif.relatedId}`);
                navigate(`/profile/photos/${photoRes.data.photo.userId}`);
            } else if (['comment_post', 'tag_post', 'status_post', 'video_post', 'photo_post'].includes(notif.type)) {
                navigate('/');
            } else if (notif.type === 'message') {
                navigate('/messages');
            } else if (notif.type === 'friendship_accepted' && notif.relatedUserId) {
                navigate(`/profile/${notif.relatedUserId}`);
            } else if (notif.type === 'friendship') {
                navigate('/people');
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
    const activeTab: Tab =
        panel === 'notifications' ? 'notifications'
            : panel === 'messages' ? 'messages'
                : path.startsWith('/profile/photos') ? 'photos'
                    : path.startsWith('/profile') ? 'profile'
                        : path === '/messages' ? 'messages'
                            : path === '/' ? 'home' : null;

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

    /* ───── Contenido de los paneles (igual en escritorio y móvil) ───── */
    const notificationsBody = (
        <>
            <div className="overflow-y-auto overscroll-contain pr-1 sm:pr-2 custom-scrollbar space-y-2 sm:space-y-3">
                {notifications.length === 0 ? (
                    <div className="py-8 sm:py-10 text-center text-[var(--text-muted)] italic text-xs sm:text-sm">
                        No tienes notificaciones
                    </div>
                ) : (
                    notifications.map((notif) => (
                        <button
                            type="button"
                            key={notif.id}
                            onClick={() => handleNotificationClick(notif)}
                            className={`w-full text-left p-3 sm:p-4 rounded-2xl sm:rounded-3xl border border-[var(--border-color)] cursor-pointer transition-colors hover:bg-[var(--border-soft)] active:bg-[var(--border-color)] group relative overflow-hidden touch-manipulation ${!notif.read ? 'bg-[var(--border-soft)]' : 'opacity-60'}`}
                        >
                            {!notif.read && (
                                <div className="absolute top-0 right-0 w-1.5 h-1.5 bg-[var(--accent)] rounded-full m-2 sm:m-3 shadow-[0_0_8px_rgba(var(--accent-rgb),0.6)]" />
                            )}
                            <div className="flex gap-2 sm:gap-3">
                                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[var(--border-soft)] flex items-center justify-center shrink-0 border border-[var(--border-color)] text-[var(--accent)]">
                                    {['comment_photo', 'comment_post'].includes(notif.type) && <MessageSquare size={17} />}
                                    {['tag_photo', 'tag_post'].includes(notif.type) && <Tag size={17} />}
                                    {['photo_post', 'video_post', 'status_post'].includes(notif.type) && <Bell size={17} />}
                                    {notif.type === 'message' && <Mail size={17} />}
                                    {notif.type === 'like' && <Heart size={17} />}
                                    {['friendship', 'friendship_accepted'].includes(notif.type) && <UserPlus size={17} />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-[13px] text-[var(--text-main)] leading-snug group-hover:text-[var(--accent)] transition-colors">
                                        {notif.content}
                                    </p>
                                    <p className="text-[10px] text-[var(--text-muted)] font-bold uppercase mt-1 tracking-widest">
                                        {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                </div>
                            </div>
                        </button>
                    ))
                )}
            </div>
            {notifications.length > 0 && (
                <button
                    onClick={markAllRead}
                    className="mt-3 sm:mt-4 py-2.5 text-[11px] font-black text-[var(--text-muted)] hover:text-[var(--accent)] active:text-[var(--accent)] uppercase tracking-widest transition-colors touch-manipulation"
                >
                    Marcar todas como leídas
                </button>
            )}
        </>
    );

    const desktopPanel = (title: string, icon: React.ReactNode, body: React.ReactNode, width: string) => (
        <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            className="fixed bottom-[calc(108px+env(safe-area-inset-bottom,0px))] left-4 right-4 z-[60] flex justify-center"
            role="dialog"
            aria-label={title}
        >
            <div className={`glass p-1 rounded-[2.5rem] shadow-2xl ring-1 ring-[var(--border-color)] w-full ${width} overflow-hidden`}>
                <div className="bg-[var(--card-bg)]/95 backdrop-blur-xl p-5 sm:p-6 flex flex-col max-h-[70vh]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
                            {icon}
                            <span>{title}</span>
                        </h3>
                        <button
                            onClick={closeAllModals}
                            aria-label="Cerrar"
                            className="p-2 hover:bg-[var(--border-soft)] active:bg-[var(--border-color)] rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors touch-manipulation"
                        >
                            <X size={20} />
                        </button>
                    </div>
                    {body}
                </div>
            </div>
        </motion.div>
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

            {/* BARRA SUPERIOR: cristal líquido con la marca; se esconde al bajar */}
            <div
                className={`ft-topbar fixed top-0 left-0 right-0 z-50 flex justify-center px-3 sm:px-4 ${topHidden ? 'ft-topbar-hidden' : ''}`}
                style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
            >
                <nav
                    ref={topBarRef}
                    aria-label="Utilidades"
                    className="flex items-center justify-center gap-1 px-1.5 h-[52px] rounded-full w-auto max-w-[calc(100vw-24px)]"
                >
                    <div className="flex items-center gap-0.5">
                        <button
                            onClick={() => navigate('/people')}
                            className="ft-icon-btn"
                            title="Buscar gente"
                            aria-label="Buscar gente"
                        >
                            <Search size={20} />
                        </button>

                        <button
                            onClick={() => togglePanel('invitations')}
                            className={`ft-icon-btn ${panel === 'invitations' ? 'ft-icon-btn-on' : ''}`}
                            title="Invitaciones"
                            aria-label="Invitaciones"
                        >
                            <UserPlus size={20} />
                        </button>

                        <button
                            onClick={() => navigate('/profile')}
                            className="flex items-center gap-1.5 h-9 px-3 bg-[var(--accent)]/12 rounded-full border border-[var(--accent)]/25 active:scale-95 transition-transform touch-manipulation"
                            title="Visitas al perfil"
                            aria-label={`${stats.visits} visitas al perfil`}
                        >
                            <BarChart2 size={15} className="text-[var(--accent)]" />
                            <span className="text-[12px] font-black text-[var(--accent)] tabular-nums">{stats.visits}</span>
                        </button>

                        <button
                            onClick={toggleTheme}
                            className="ft-icon-btn"
                            title={theme === 'light' ? 'Modo oscuro' : 'Modo claro'}
                            aria-label={theme === 'light' ? 'Modo oscuro' : 'Modo claro'}
                        >
                            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
                        </button>

                        <button
                            onClick={logout}
                            className="ft-icon-btn !text-red-400 hover:!text-red-500"
                            title="Salir"
                            aria-label="Salir"
                        >
                            <LogOut size={20} />
                        </button>
                    </div>
                </nav>
            </div>

            {/* BARRA INFERIOR: la original de Fourtty (3 + logo + 3), con cristal líquido,
                indicador que se desliza con muelle y tamaño adaptado a cada pantalla */}
            <div className="ft-dock">
                <nav ref={bottomNavRef} aria-label="Navegación principal" className="ft-nav">
                    <div className="ft-nav-group">
                        <NavButton label="Inicio" active={activeTab === 'home'} onClick={() => go('/')}>
                            <Home />
                        </NavButton>
                        <NavButton label="Fotos" active={activeTab === 'photos'} onClick={() => go('/profile/photos')}>
                            <ImageIcon />
                        </NavButton>
                        <button
                            ref={plusRef}
                            type="button"
                            onClick={pickPhoto}
                            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                            className="ft-nav-plus"
                            aria-label="Subir foto (mantén pulsado para más opciones)"
                            title="Subir foto · mantén pulsado para más"
                        >
                            <Plus strokeWidth={3} />
                        </button>
                    </div>

                    <button type="button" onClick={() => go('/')} className="ft-nav-logo" aria-label="Fourtty, inicio">
                        <span className="brand-font">fourtty</span>
                        <i aria-hidden="true" />
                    </button>

                    <div className="ft-nav-group">
                        <NavButton label="Avisos" active={activeTab === 'notifications'} onClick={() => togglePanel('notifications')}>
                            <span className="relative inline-flex">
                                <Bell />
                                <LiquidBadge value={unreadNotifs} color="#FF453A" max={99} className="ft-nav-badge" />
                            </span>
                        </NavButton>
                        <NavButton label="Perfil" active={activeTab === 'profile'} onClick={() => go('/profile')}>
                            <User />
                        </NavButton>
                        <NavButton label="Mensajes" active={activeTab === 'messages'} onClick={() => togglePanel('messages')}>
                            <MessageSquare />
                        </NavButton>
                    </div>
                </nav>
            </div>

            {/* Paneles: hojas de cristal en el móvil, tarjetas flotantes en escritorio */}
            {isMobile ? (
                <>
                    <LiquidSheet open={panel === 'notifications'} onClose={closeAllModals} title="Notificaciones" detents={[0.6, 0.92]} glass={sheetGlass}>
                        <div className="flex flex-col px-3 pb-6 max-h-[80vh]">{notificationsBody}</div>
                    </LiquidSheet>
                    <LiquidSheet open={panel === 'invitations'} onClose={closeAllModals} title="Invitaciones" detents={[0.6, 0.92]} glass={sheetGlass}>
                        <div className="px-3 pb-6"><Invitations compact /></div>
                    </LiquidSheet>
                    <LiquidSheet open={panel === 'messages'} onClose={closeAllModals} title="Mensajes" detents={[0.6, 0.92]} glass={sheetGlass}>
                        <div className="px-2 pb-6" onClick={(e) => { if ((e.target as HTMLElement).closest('[data-open-chat]')) closeAllModals(); }}>
                            <Inbox />
                        </div>
                    </LiquidSheet>
                </>
            ) : (
                <AnimatePresence>
                    {panel === 'invitations' && desktopPanel('Invitaciones', <UserPlus className="text-[var(--accent)]" size={20} />, <Invitations compact />, 'max-w-[400px]')}
                    {panel === 'notifications' && desktopPanel('Notificaciones', <Bell className="text-[var(--accent)]" size={20} />, notificationsBody, 'max-w-[400px]')}
                    {panel === 'messages' && desktopPanel('Mensajes', <Mail className="text-[var(--accent)]" size={20} />,
                        <div className="overflow-y-auto custom-scrollbar pr-2" onClick={(e) => { if ((e.target as HTMLElement).closest('[data-open-chat]')) closeAllModals(); }}>
                            <Inbox />
                        </div>, 'max-w-[500px]')}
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
                        onSuccess={() => { }}
                    />
                )}
            </AnimatePresence>
        </>
    );
};

export default Navbar;
