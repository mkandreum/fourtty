import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ImagePlus, X, Bell } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useSocket } from '../contexts/SocketContext';
import api, { apiError } from '../api';
import { usePullRefresh } from './LiquidUI';
import { Avatar, EmptyState } from './ui';
import { glassFor } from '../liquid';
import { useTheme } from '../contexts/ThemeContext';

import { Post } from '../types';
import PostCard from './PostCard';
import { usePhotoModal } from '../contexts/PhotoModalContext';

// Solo las solicitudes llevan botones Aceptar/Rechazar (no los avisos de "ha aceptado",
// que en notificaciones antiguas también tenían el tipo 'friendship')
const isFriendRequest = (notif: any) => notif.type === 'friendship' && !/aceptado/i.test(notif.content || '');

const Feed: React.FC = () => {
   const { user, updateUser } = useAuth();
   const { showToast } = useToast();
   const navigate = useNavigate();
   const location = useLocation();
   const { openPhoto } = usePhotoModal();
   const { theme } = useTheme();
   const { socket } = useSocket();
   const [statusText, setStatusText] = useState('');
   const [selectedFile, setSelectedFile] = useState<File | null>(null);
   const [previewUrl, setPreviewUrl] = useState<string | null>(null);
   const [posts, setPosts] = useState<Post[]>([]);
   const [isLoading, setIsLoading] = useState(true);
   const [page, setPage] = useState(1);
   const [hasMore, setHasMore] = useState(true);
   const [isLoadingMore, setIsLoadingMore] = useState(false);
   const [limit] = useState(10);
   const observer = useRef<IntersectionObserver | null>(null);
   const lastPostElementRef = useCallback((node: HTMLDivElement | null) => {
      if (isLoading || isLoadingMore) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver(entries => {
         if (entries[0].isIntersecting && hasMore) {
            setPage(prev => prev + 1);
         }
      });
      if (node) observer.current.observe(node);
   }, [isLoading, isLoadingMore, hasMore]);

   const getAvatarUrl = (avatar?: string | null, name?: string, lastName?: string) => {
      if (!avatar) return `https://ui-avatars.com/api/?name=${name || ''}+${lastName || ''}&background=random`;
      if (avatar && avatar.startsWith('http')) return avatar;
      return `${import.meta.env.VITE_API_URL?.replace('/api', '')}${avatar}`;
   };

   const [unreadNotifications, setUnreadNotifications] = useState<any[]>([]);
   const [stats, setStats] = useState({ visits: 0 });
   const [recentVisitors, setRecentVisitors] = useState<any[]>([]);

   // Tirar hacia abajo arriba del todo (móvil): gota de cristal y se recarga el muro
   usePullRefresh(async () => {
      setPage(1);
      setHasMore(true);
      await fetchFeed(1, true);
   }, { glass: glassFor(theme) });

   const fetchFeed = async (pageNum: number, isRefresh = false) => {
      try {
         const response = await api.get(`/posts/feed?page=${pageNum}&limit=${limit}`);

         if (isRefresh) {
            setPosts(response.data.posts);
         } else {
            setPosts(prev => [...prev, ...response.data.posts]);
         }

         const { total, page: currentPage, limit: currentLimit } = response.data.pagination;
         setHasMore(currentPage * currentLimit < total);

      } catch (error) {
         console.error("Error fetching feed:", error);
      }
   };

   useEffect(() => {
      if (socket) {
         const handleNewNotification = (notification: any) => {
            setUnreadNotifications(prev => [notification, ...prev]);
         };

         socket.on('notification', handleNewNotification);
         return () => {
            socket.off('notification', handleNewNotification);
         };
      }
   }, [socket]);

   useEffect(() => {
      fetchUnreadNotifications();
      fetchStats();
      fetchRecentVisitors();
   }, []);

   useEffect(() => {
      const getPosts = async () => {
         if (page === 1) {
            setIsLoading(true);
            await fetchFeed(1, true);
            setIsLoading(false);
         } else {
            setIsLoadingMore(true);
            await fetchFeed(page);
            setIsLoadingMore(false);
         }
      };
      getPosts();
   }, [page]);

   const fetchUnreadNotifications = async () => {
      try {
         const res = await api.get('/notifications');
         setUnreadNotifications(res.data.notifications.filter((n: any) => !n.read));
      } catch (error) {
         console.error("Error fetching notifications:", error);
      }
   };

   const fetchStats = async () => {
      try {
         const res = await api.get('/stats');
         setStats({ visits: res.data.visits });
      } catch (error) {
         console.error("Error fetching stats:", error);
      }
   };

   const fetchRecentVisitors = async () => {
      try {
         const res = await api.get('/visitors');
         setRecentVisitors(res.data.visitors);
      } catch (error) {
         console.error("Error fetching visitors:", error);
      }
   };

   const [isSubmitting, setIsSubmitting] = useState(false);

   // Recargar el muro cuando se sube una foto desde la barra
   useEffect(() => {
      const refresh = () => { setPage(1); fetchFeed(1, true); };
      window.addEventListener('fourtty:refresh-feed', refresh);
      return () => window.removeEventListener('fourtty:refresh-feed', refresh);
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);

   const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
         setSelectedFile(file);
         const url = URL.createObjectURL(file);
         setPreviewUrl(url);
      }
   };

   const removeFile = () => {
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
   };

   const handleUpdateStatus = async () => {
      if ((!statusText.trim() && !selectedFile) || !user) return;
      setIsSubmitting(true);

      try {
         if (statusText.trim()) {
            await api.put(`/users/${user.id}`, { status: statusText });
            updateUser({ ...user, status: statusText });
         }

         const formData = new FormData();
         if (selectedFile) {
            // Use /photos endpoint for images so they go to gallery + feed
            formData.append('image', selectedFile);
            formData.append('caption', statusText);

            await api.post('/photos', formData, {
               headers: { 'Content-Type': undefined }
            });
         } else {
            // Use /posts endpoint for text status
            formData.append('content', statusText);
            formData.append('type', 'status');

            await api.post('/posts', formData, {
               headers: { 'Content-Type': undefined }
            });
         }
         setStatusText('');
         removeFile();
         setPage(1);
         await fetchFeed(1, true);
         setHasMore(true);
         showToast("Publicado correctamente", "success");
      } catch (error) {
         console.error("Error updating status:", error);
         showToast(apiError(error, "Error al publicar"), "error");
      } finally {
         setIsSubmitting(false);
      }
   };

   const handleToggleLike = async (postId: number) => {
      try {
         const response = await api.post(`/posts/${postId}/like`);
         const { liked } = response.data;

         setPosts(prev => prev.map(p => {
            if (p.id === postId) {
               return {
                  ...p,
                  likedByMe: liked,
                  _count: {
                     ...p._count,
                     likes: liked ? (p._count?.likes || 0) + 1 : Math.max(0, (p._count?.likes || 0) - 1)
                  }
               };
            }
            return p;
         }));

      } catch (error) {
         console.error("Error toggling like:", error);
      }
   };

   const handleDeletePost = async (postId: number) => {
      if (!window.confirm("¿Estás seguro de que quieres borrar esta publicación?")) return;

      try {
         await api.delete(`/posts/${postId}`);
         setPosts(prev => prev.filter(p => p.id !== postId));
         showToast("Publicación borrada", "success");
      } catch (error) {
         console.error("Error deleting post:", error);
         showToast("No se pudo borrar la publicación", "error");
      }
   };

   const handleAcceptFriend = async (friendshipId: number, notificationId: number) => {
      try {
         await api.put(`/friendships/${friendshipId}/accept`);
         showToast("Solicitud aceptada", "success");
         setUnreadNotifications(prev => prev.filter(n => n.id !== notificationId));
         fetchStats();
      } catch (error: any) {
         console.error("Error accepting friend:", error);
         if (error.response?.status === 404) {
            setUnreadNotifications(prev => prev.filter(n => n.id !== notificationId));
         } else {
            showToast("Error al aceptar solicitud", "error");
         }
      }
   };

   const handleRejectFriend = async (friendshipId: number, notificationId: number) => {
      try {
         await api.put(`/friendships/${friendshipId}/reject`);
         showToast("Solicitud rechazada", "info");
         setUnreadNotifications(prev => prev.filter(n => n.id !== notificationId));
         fetchStats();
      } catch (error: any) {
         console.error("Error rejecting friend:", error);
         if (error.response?.status === 404) {
            setUnreadNotifications(prev => prev.filter(n => n.id !== notificationId));
         } else {
            showToast("Error al rechazar solicitud", "error");
         }
      }
   };

   const handleNotificationClick = async (notif: any) => {
      try {
         await api.delete(`/notifications/${notif.id}`);
         setUnreadNotifications(prev => prev.filter(n => n.id !== notif.id));
      } catch (e) {
         console.error(e);
      }

      try {
         if (['comment_photo', 'tag_photo'].includes(notif.type)) {
            // La foto puede ser de otra persona (p. ej. cuando te etiquetan):
            // primero se averigua su dueño y luego se carga su galería.
            const single = await api.get(`/photos/${notif.relatedId}`);
            const ownerId = single.data.photo.userId;
            const photoRes = await api.get(`/photos/user/${ownerId}`);
            const photos = photoRes.data.photos;
            const targetPhoto = photos.find((p: any) => p.id === notif.relatedId) || single.data.photo;
            openPhoto(targetPhoto, photos);
         } else if (['comment_post', 'tag_post', 'status_post', 'video_post', 'photo_post'].includes(notif.type)) {
            if (location.pathname === '/') {
               window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
               navigate('/');
            }
         } else if (notif.type === 'message') {
            navigate('/messages');
         } else if (notif.type === 'friendship_accepted' && notif.relatedUserId) {
            navigate(`/profile/${notif.relatedUserId}`);
         }
      } catch (error) {
         console.error('Error handling notification click:', error);
         navigate('/');
      }
   };

   const requests = unreadNotifications.filter(isFriendRequest);
   const otherUnread = unreadNotifications.filter(n => !isFriendRequest(n));
   const firstName = user?.name?.split(' ')[0] || '';
   const canPublish = !isSubmitting && (!!statusText.trim() || !!selectedFile);


   return (
      <div className="pb-6">
         <h1 className="sr-only lg:not-sr-only lg:block text-[30px] font-bold tracking-[-0.03em] mb-5">Inicio</h1>

         {/* Publicar */}
         <section className="card p-4 mb-4" aria-label="Publicar">
            <div className="flex gap-3">
               <Avatar src={user?.avatar} name={user?.name} lastName={user?.lastName} size={44} />
               <div className="flex-1 min-w-0">
                  <label htmlFor="composer-input" className="sr-only">¿Qué cuentas?</label>
                  <textarea
                     id="composer-input"
                     className="w-full bg-transparent outline-none resize-none text-[17px] leading-snug placeholder:text-[var(--faint)] min-h-[48px] pt-2.5"
                     value={statusText}
                     rows={statusText.length > 60 ? 3 : 1}
                     onChange={(e) => setStatusText(e.target.value.slice(0, 140))}
                     placeholder={`¿Qué cuentas, ${firstName}?`}
                  />
                  {previewUrl && (
                     <div className="relative mt-2 inline-block">
                        <img src={previewUrl} alt="Foto que vas a publicar" className="max-h-[260px] rounded-[var(--radius-media)] object-cover" />
                        <button onClick={removeFile} aria-label="Quitar la foto" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/75">
                           <X size={16} />
                        </button>
                     </div>
                  )}
               </div>
            </div>
            <div className="flex items-center justify-between gap-3 mt-3 pl-[56px]">
               <input type="file" id="status-photo-upload" className="hidden" accept="image/*" onChange={handleFileChange} />
               <button onClick={() => document.getElementById('status-photo-upload')?.click()} className="btn btn-ghost btn-sm -ml-3">
                  <ImagePlus size={18} /> Foto
               </button>
               <div className="flex items-center gap-3">
                  {statusText.length > 0 && <span className={`meta tabular ${statusText.length > 125 ? 'text-[var(--negative)]' : ''}`}>{140 - statusText.length}</span>}
                  <button onClick={handleUpdateStatus} disabled={!canPublish} className="btn btn-primary">
                     {isSubmitting ? 'Publicando…' : 'Publicar'}
                  </button>
               </div>
            </div>
         </section>

         {/* Solicitudes de amistad (en escritorio grande también están en la columna derecha) */}
         {requests.length > 0 && (
            <section className="card p-4 mb-4 xl:hidden" aria-labelledby="feed-requests">
               <h2 id="feed-requests" className="section-title mb-1">{requests.length === 1 ? '1 solicitud de amistad' : `${requests.length} solicitudes de amistad`}</h2>
               <ul>
                  {requests.slice(0, 3).map(notif => (
                     <li key={notif.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                        <Avatar name={notif.content?.split(' ')[0]} size={40} onClick={() => notif.relatedUserId && navigate(`/profile/${notif.relatedUserId}`)} />
                        <p className="flex-1 min-w-[160px] text-[14px] leading-snug">{notif.content}</p>
                        <div className="flex gap-2 shrink-0 ml-[52px] sm:ml-0">
                           <button className="btn btn-primary btn-sm" onClick={() => handleAcceptFriend(notif.relatedId, notif.id)}>Aceptar</button>
                           <button className="btn btn-ghost btn-sm" onClick={() => handleRejectFriend(notif.relatedId, notif.id)} aria-label="Rechazar solicitud">Ahora no</button>
                        </div>
                     </li>
                  ))}
               </ul>
            </section>
         )}

         {/* Avisos: una línea con el número, no una lista que tape el muro */}
         {otherUnread.length > 0 && (
            <button
               type="button"
               onClick={() => window.dispatchEvent(new CustomEvent('fourtty:open-panel', { detail: 'notifications' }))}
               className="w-full flex items-center gap-3 rounded-[var(--radius-card)] bg-[var(--accent-soft)] text-[var(--accent-ink)] px-4 py-3 mb-4 text-left hover:bg-[var(--accent-track)] transition-colors"
            >
               <Bell size={18} className="shrink-0" />
               <span className="flex-1 min-w-0 text-[14px] truncate">
                  <b className="font-semibold">{otherUnread.length === 1 ? '1 aviso nuevo' : `${otherUnread.length} avisos nuevos`}</b>
                  <span className="opacity-80"> · {otherUnread[0].content}</span>
               </span>
               <span className="text-[13px] font-semibold shrink-0">Ver</span>
            </button>
         )}

         {/* Publicaciones */}
         {isLoading ? (
            <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando publicaciones">
               {[0, 1, 2].map(i => (
                  <div key={i} className="card p-4">
                     <div className="flex gap-3 items-center"><div className="ft-skeleton w-11 h-11 !rounded-full" /><div className="flex-1"><div className="ft-skeleton h-3.5 w-1/3" /><div className="ft-skeleton h-3 w-1/5 mt-2" /></div></div>
                     <div className="ft-skeleton h-3.5 w-4/5 mt-4" /><div className="ft-skeleton h-3.5 w-3/5 mt-2" />
                     {i === 0 && <div className="ft-skeleton h-56 w-full mt-4" />}
                  </div>
               ))}
            </div>
         ) : posts.length === 0 ? (
            <div className="card">
               <EmptyState
                  title="Todavía no hay nada por aquí"
                  text="Publica lo primero o invita a tus amigos: lo que compartan aparecerá en tu muro."
                  action={<button className="btn btn-primary" onClick={() => document.getElementById('composer-input')?.focus()}>Escribir algo</button>}
               />
            </div>
         ) : (
            <div className="flex flex-col gap-4">
               {posts.map((post) => (
                  <PostCard key={post.id} post={post} isOwn={post.userId === user?.id} onLike={handleToggleLike} onDelete={handleDeletePost} />
               ))}
            </div>
         )}

         {/* Scroll infinito */}
         <div ref={lastPostElementRef} className="h-16 flex items-center justify-center mt-4">
            {isLoadingMore && <span className="meta">Cargando más…</span>}
            {!hasMore && posts.length > 0 && <span className="meta">Ya lo has visto todo</span>}
         </div>
      </div>
   );
};

export default Feed;
