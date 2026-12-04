import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Heart, Plus, Image as ImageIcon, Lock } from 'lucide-react';
import api, { apiError } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { usePhotoModal } from '../contexts/PhotoModalContext';
import { Photo } from '../types';
import { menuRef } from './LiquidUI';
import { glassFor, icons } from '../liquid';
import { assetUrl, EmptyState, PageHeader } from './ui';

/** Las fotos de una persona: cuadrícula a sangre, recortes iguales. */
const Gallery: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const { showToast } = useToast();
    const { theme } = useTheme();
    const { openPhoto } = usePhotoModal();
    const navigate = useNavigate();
    const [photos, setPhotos] = useState<Photo[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [restricted, setRestricted] = useState(false);
    const [owner, setOwner] = useState<{ id: number; name: string } | null>(null);

    const targetUserId = id || user?.id;
    const isOwn = !!user && Number(targetUserId) === user.id;

    const fetchPhotos = async () => {
        if (!targetUserId) return;
        setRestricted(false);
        try {
            const [photosRes, userRes] = await Promise.all([
                api.get(`/photos/user/${targetUserId}`),
                api.get(`/users/${targetUserId}`),
            ]);
            setPhotos(photosRes.data.photos.map((p: any) => ({ ...p, user: userRes.data.user })));
            setOwner({ id: userRes.data.user.id, name: userRes.data.user.name });
        } catch (e: any) {
            if (e?.response?.status === 403) setRestricted(true);
            else console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { setIsLoading(true); fetchPhotos(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [targetUserId]);

    // Al subir una foto desde la barra, aparece aquí sin recargar
    useEffect(() => {
        if (!isOwn) return;
        const refresh = () => fetchPhotos();
        window.addEventListener('fourtty:refresh-feed', refresh);
        return () => window.removeEventListener('fourtty:refresh-feed', refresh);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOwn, targetUserId]);

    const handleDelete = async (photoId: number) => {
        if (!window.confirm('¿Borrar esta foto? También desaparece del muro.')) return;
        try {
            await api.delete(`/photos/${photoId}`);
            setPhotos(prev => prev.filter(p => p.id !== photoId));
            showToast('Foto borrada', 'success');
        } catch (e) {
            showToast(apiError(e, 'No se pudo borrar la foto'), 'error');
        }
    };

    const title = isOwn ? 'Tus fotos' : owner ? `Fotos de ${owner.name}` : 'Fotos';
    const upload = isOwn ? (
        <button className="btn btn-primary" onClick={() => document.getElementById('nav-photo-upload')?.click()}>
            <Plus size={18} strokeWidth={2.5} /> Subir foto
        </button>
    ) : undefined;

    if (isLoading) {
        return (
            <div aria-busy="true" aria-label="Cargando fotos">
                <div className="ft-skeleton h-8 w-48 mb-6" />
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1 sm:gap-2">
                    {Array.from({ length: 12 }).map((_, i) => <div key={i} className="ft-skeleton aspect-square !rounded-[6px]" />)}
                </div>
            </div>
        );
    }

    if (restricted) {
        return <div className="card"><EmptyState icon={<Lock size={28} />} title="Fotos privadas" text="Solo sus amigos pueden ver sus fotos." /></div>;
    }

    return (
        <div className="pb-6">
            <PageHeader
                title={title}
                subtitle={<span className="tabular">{photos.length === 1 ? '1 foto' : `${photos.length} fotos`}</span>}
                action={upload}
            />

            {photos.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={<ImageIcon size={28} />}
                        title={isOwn ? 'Aún no has subido fotos' : `${owner?.name || 'Esta persona'} aún no ha subido fotos`}
                        text={isOwn ? 'Las fotos que subas aparecen aquí y en el muro de tus amigos.' : undefined}
                        action={isOwn ? upload : <button className="btn btn-secondary" onClick={() => owner && navigate(`/profile/${owner.id}`)}>Ver su perfil</button>}
                    />
                </div>
            ) : (
                <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1 sm:gap-2" aria-label={title}>
                    {photos.map(photo => (
                        <li
                            key={photo.id}
                            ref={menuRef([
                                { label: 'Ver foto', icon: icons.photos, onSelect: () => openPhoto(photo, photos) },
                                ...(isOwn ? [{ label: 'Borrar', icon: icons.trash, destructive: true, onSelect: () => handleDelete(photo.id) }] : []),
                            ], { glass: glassFor(theme) })}
                        >
                            <button
                                type="button"
                                onClick={() => openPhoto(photo, photos)}
                                className="group relative block w-full aspect-square overflow-hidden rounded-[6px] sm:rounded-[10px] bg-[var(--raised)]"
                                aria-label={photo.caption ? `Ver foto: ${photo.caption}` : 'Ver foto'}
                            >
                                <img src={assetUrl(photo.url)} alt={photo.caption || ''} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                                {(photo._count?.likes ?? 0) > 0 && (
                                    <span className="absolute left-1.5 bottom-1.5 sm:left-2 sm:bottom-2 inline-flex items-center gap-1 rounded-full bg-black/55 text-white text-[11px] font-semibold px-2 py-0.5 tabular">
                                        <Heart size={11} fill="currentColor" /> {photo._count?.likes}
                                    </span>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default Gallery;
