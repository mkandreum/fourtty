import React, { useState, useEffect, useRef } from 'react';
import { X, Tag, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api, { apiError } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { usePhotoModal } from '../contexts/PhotoModalContext';
import CommentSection from './CommentSection';
import { Avatar, assetUrl, timeAgo } from './ui';

const PhotoModal: React.FC = () => {
    const { activePhoto, playlist, isOpen, closePhoto, openPhoto, updateActivePhoto } = usePhotoModal();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [isTagging, setIsTagging] = useState(false);
    const [friends, setFriends] = useState<any[]>([]);
    const [showFriendList, setShowFriendList] = useState<{ x: number, y: number } | null>(null);
    const imgRef = useRef<HTMLImageElement>(null);

    useEffect(() => {
        if (activePhoto) {
            fetchFriends();
        }
    }, [activePhoto]);

    const fetchFriends = async () => {
        try {
            const res = await api.get('/friendships');
            setFriends(res.data.friends);
        } catch (e) {
            console.error(e);
        }
    };

    const getPhotoUrl = (url: string) => {
        if (url.startsWith('http')) return url;
        return `${import.meta.env.VITE_API_URL?.replace('/api', '')}${url}`;
    };

    const handleToggleLike = async () => {
        if (!activePhoto) return;
        try {
            const res = await api.post(`/photos/${activePhoto.id}/like`);
            const { liked } = res.data;
            updateActivePhoto({
                ...activePhoto,
                likedByMe: liked,
                _count: {
                    ...activePhoto._count,
                    likes: liked ? (activePhoto._count?.likes || 0) + 1 : Math.max(0, (activePhoto._count?.likes || 0) - 1)
                }
            });
        } catch (e) {
            console.error(e);
        }
    };

    const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
        if (!isTagging || !imgRef.current) return;
        const rect = imgRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setShowFriendList({ x, y });
    };

    const handleAddTag = async (friendId: number) => {
        if (!activePhoto || !showFriendList) return;
        try {
            const res = await api.post(`/photos/${activePhoto.id}/tag`, {
                userId: friendId,
                x: showFriendList.x,
                y: showFriendList.y
            });
            updateActivePhoto({
                ...activePhoto,
                photoTags: [...(activePhoto.photoTags || []), res.data.tag]
            });
            setShowFriendList(null);
            setIsTagging(false);
        } catch (e) {
            console.error(e);
            alert(apiError(e, 'Error al etiquetar'));
        }
    };

    const goToPrev = () => {
        if (playlist.length <= 1 || !activePhoto) return;
        const idx = playlist.findIndex(p => p.id === activePhoto.id);
        const prevIdx = idx > 0 ? idx - 1 : playlist.length - 1;
        openPhoto(playlist[prevIdx], playlist);
    };

    const goToNext = () => {
        if (playlist.length <= 1 || !activePhoto) return;
        const idx = playlist.findIndex(p => p.id === activePhoto.id);
        const nextIdx = idx < playlist.length - 1 ? idx + 1 : 0;
        openPhoto(playlist[nextIdx], playlist);
    };

    // Teclado: flechas para pasar fotos, Escape para cerrar
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
            if (e.key === 'Escape') { if (showFriendList) setShowFriendList(null); else closePhoto(); }
            if (e.key === 'ArrowLeft') goToPrev();
            if (e.key === 'ArrowRight') goToNext();
        };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, activePhoto?.id, showFriendList]);

    if (!isOpen || !activePhoto) return null;

    const currentIndex = playlist.findIndex(p => p.id === activePhoto.id);
    const owner = activePhoto.user;
    const likes = activePhoto._count?.likes || 0;
    const tags = activePhoto.photoTags || [];
    const many = playlist.length > 1;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[300] bg-[#0b0b0c] flex flex-col lg:flex-row"
                role="dialog"
                aria-modal="true"
                aria-label={`Foto de ${owner?.name || ''}`}
            >
                {/* La foto */}
                <div className="relative flex-1 min-h-0 flex items-center justify-center lg:h-full" style={{ minHeight: '46dvh' }}>
                    <div className="absolute top-0 inset-x-0 flex items-center justify-between p-3 z-10" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}>
                        <span className="text-white/70 text-[14px] tabular pl-2">{many ? `${currentIndex + 1} de ${playlist.length}` : ''}</span>
                        <button onClick={closePhoto} className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center" aria-label="Cerrar"><X size={22} /></button>
                    </div>

                    <div className="relative max-w-full max-h-full">
                        <img
                            ref={imgRef}
                            src={assetUrl(activePhoto.url)}
                            onClick={handleImageClick}
                            className={`block max-w-full max-h-[56dvh] lg:max-h-[100dvh] object-contain select-none ${isTagging ? 'cursor-crosshair' : ''}`}
                            alt={activePhoto.caption || `Foto de ${owner?.name || ''}`}
                            draggable={false}
                        />
                        {tags.filter((t: any) => t.x != null && t.y != null).map((tag: any) => (
                            <span key={tag.id} className="absolute -translate-x-1/2 mt-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[12px] font-medium whitespace-nowrap pointer-events-none" style={{ left: `${tag.x}%`, top: `${tag.y}%` }}>
                                {tag.user?.name}
                            </span>
                        ))}
                        {showFriendList && (
                            <div className="absolute z-20 w-[220px] bg-[var(--surface)] text-[var(--text)] rounded-[14px] shadow-2xl overflow-hidden" style={{ left: `min(${showFriendList.x}%, calc(100% - 220px))`, top: `min(${showFriendList.y}%, calc(100% - 240px))` }}>
                                <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)]">
                                    <span className="text-[13px] font-semibold">¿Quién es?</span>
                                    <button onClick={() => setShowFriendList(null)} className="icon-btn !w-8 !h-8" aria-label="Cancelar"><X size={16} /></button>
                                </div>
                                <ul className="max-h-[200px] overflow-y-auto p-1">
                                    {friends.length === 0 && <li className="meta p-3">No tienes amigos que etiquetar.</li>}
                                    {friends.map(f => (
                                        <li key={f.id}>
                                            <button onClick={() => handleAddTag(f.id)} className="row !py-2">
                                                <Avatar src={f.avatar} name={f.name} lastName={f.lastName} size={28} />
                                                <span className="text-[14px] truncate">{f.name} {f.lastName}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    {many && (
                        <>
                            <button onClick={goToPrev} className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center" aria-label="Foto anterior"><ChevronLeft size={24} /></button>
                            <button onClick={goToNext} className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center" aria-label="Foto siguiente"><ChevronRight size={24} /></button>
                        </>
                    )}
                    {isTagging && !showFriendList && (
                        <p className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white text-[13px] px-3 py-1.5 rounded-full">Toca a la persona en la foto</p>
                    )}
                </div>

                {/* Información, «Me mola» y comentarios */}
                <aside className="bg-[var(--surface)] text-[var(--text)] w-full lg:w-[380px] lg:h-full flex flex-col min-h-0 max-h-[54dvh] lg:max-h-none rounded-t-[22px] lg:rounded-none" aria-label="Detalles de la foto">
                    <div className="flex-1 min-h-0 overflow-y-auto p-5" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}>
                        <div className="flex items-center gap-3">
                            <Avatar src={owner?.avatar} name={owner?.name} lastName={owner?.lastName} size={44} onClick={() => { closePhoto(); navigate(`/profile/${activePhoto.userId}`); }} />
                            <div className="min-w-0">
                                <button onClick={() => { closePhoto(); navigate(`/profile/${activePhoto.userId}`); }} className="block text-[15px] font-semibold truncate hover:underline">{owner?.name} {owner?.lastName}</button>
                                <p className="meta">{timeAgo(activePhoto.createdAt)}</p>
                            </div>
                        </div>
                        {activePhoto.caption && <p className="text-[16px] leading-relaxed mt-4 whitespace-pre-line">{activePhoto.caption}</p>}

                        <div className="flex flex-wrap items-center gap-2 mt-4">
                            <button onClick={handleToggleLike} aria-pressed={!!activePhoto.likedByMe} className={`btn btn-sm ${activePhoto.likedByMe ? 'btn-soft' : 'btn-secondary'}`}>
                                <Heart size={17} fill={activePhoto.likedByMe ? 'currentColor' : 'none'} /> Me mola {likes > 0 && <span className="tabular">{likes}</span>}
                            </button>
                            <button onClick={() => { setIsTagging(t => !t); setShowFriendList(null); }} aria-pressed={isTagging} className={`btn btn-sm ${isTagging ? 'btn-soft' : 'btn-secondary'}`}>
                                <Tag size={16} /> {isTagging ? 'Cancelar' : 'Etiquetar'}
                            </button>
                        </div>

                        {tags.length > 0 && (
                            <p className="meta mt-3">
                                Salen: {tags.map((t: any, i: number) => (
                                    <React.Fragment key={t.id}>
                                        {i > 0 && ', '}
                                        <button onClick={() => { closePhoto(); navigate(`/profile/${t.userId ?? t.user?.id}`); }} className="font-semibold text-[var(--text)] hover:underline">{t.user?.name}</button>
                                    </React.Fragment>
                                ))}
                            </p>
                        )}

                        <div className="mt-5 pt-5 border-t border-[var(--border)]">
                            <h2 className="section-title mb-3">Comentarios</h2>
                            <CommentSection key={activePhoto.id} photoId={activePhoto.id} isPhoto initialCommentsCount={activePhoto._count?.comments || 0} />
                        </div>
                    </div>
                </aside>
            </motion.div>
        </AnimatePresence>
    );
};

export default PhotoModal;
