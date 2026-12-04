import React, { useState, useEffect } from 'react';
import { Camera, MapPin, Briefcase, Heart, Cake, MessageCircle, UserPlus, Check, ImagePlus, X, Lock, Users, Image as ImageIcon } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import Cropper from 'react-easy-crop';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { usePhotoModal } from '../contexts/PhotoModalContext';
import { useTheme } from '../contexts/ThemeContext';
import api, { apiError } from '../api';
import { User, Post } from '../types';
import { openChatWith } from './ChatBar';
import { LiquidSegmented, LiquidSlider } from './LiquidUI';
import { ACCENT, contentFor, glassFor } from '../liquid';
import PostCard from './PostCard';
import Dialog from './Dialog';
import { Avatar, EmptyState } from './ui';

const PRIVACY_VALUES = ['public', 'friends', 'private'];
const RELATIONSHIP = ['Soltero', 'Soltera', 'En una relación', 'Casado', 'Casada', 'Es complicado'];
type Tab = 'wall' | 'friends' | 'about';

const Profile: React.FC = () => {
   const { theme } = useTheme();
   const { user, updateUser, logout } = useAuth();
   const { showToast } = useToast();
   const { id } = useParams<{ id: string }>();
   const navigate = useNavigate();
   const { openPhoto } = usePhotoModal();
   const [profileUser, setProfileUser] = useState<User | null>(null);
   const [friends, setFriends] = useState<User[]>([]);
   const [friendStatus, setFriendStatus] = useState<'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'self'>('self');
   const [friendshipId, setFriendshipId] = useState<number | null>(null);
   const [wallPosts, setWallPosts] = useState<Post[]>([]);
   const [wallInput, setWallInput] = useState('');
   const [isLoading, setIsLoading] = useState(true);
   const [isUploading, setIsUploading] = useState(false);
   const [isEditing, setIsEditing] = useState(false);
   const [isRestricted, setIsRestricted] = useState(false);
   const [editData, setEditData] = useState<Partial<User>>({});
   const [stats, setStats] = useState({ visits: 0 });
   const [recentVisitors, setRecentVisitors] = useState<User[]>([]);
   const [postImage, setPostImage] = useState<File | null>(null);
   const [wallPreviewUrl, setWallPreviewUrl] = useState<string | null>(null);

   const handleWallFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
         setPostImage(file);
         const url = URL.createObjectURL(file);
         setWallPreviewUrl(url);
      }
   };

   const removeWallFile = () => {
      setPostImage(null);
      if (wallPreviewUrl) URL.revokeObjectURL(wallPreviewUrl);
      setWallPreviewUrl(null);
   };
   const [imageToCrop, setImageToCrop] = useState<string | null>(null);
   const [crop, setCrop] = useState({ x: 0, y: 0 });
   const [zoom, setZoom] = useState(1);
   const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

   const isOwnProfile = !id || (user && user.id === Number(id));

   useEffect(() => {
      const fetchProfile = async () => {
         setIsLoading(true);
         try {
            const targetUserId = id ? Number(id) : user?.id;
            if (!targetUserId) return;

            // Siempre del servidor: los datos de la sesión no traen los contadores (fotos, publicaciones)
            const userRes = await api.get(`/users/${targetUserId}`);
            let userData = targetUserId === user?.id ? { ...user, ...userRes.data.user } : userRes.data.user;
            setProfileUser(userData || null);
            setEditData(userData || {});

            if (targetUserId !== user?.id) {
               const statusRes = await api.get(`/friendships/status/${targetUserId}`);
               setFriendStatus(statusRes.data.status);
               setFriendshipId(statusRes.data.friendshipId);
            } else {
               setFriendStatus('self');
            }

            if (userData) {
               const [friendsRes, postsRes] = await Promise.all([
                  api.get(`/users/${userData.id}/friends`),
                  api.get(`/posts/user/${userData.id}`)
               ]);

               setFriends(friendsRes.data.friends);
               setWallPosts(postsRes.data.posts);

               if (!isOwnProfile) {
                  api.post(`/visit/${targetUserId}`).catch(e => console.error("Track visit error:", e));
               } else {
                  // Fetch stats and visitors for own profile
                  const [statsRes, visitorsRes] = await Promise.all([
                     api.get('/stats'),
                     api.get('/visitors')
                  ]);
                  setStats({ visits: statsRes.data.visits });
                  setRecentVisitors(visitorsRes.data.visitors);
               }
            }
         } catch (error: any) {
            console.error("Error loading profile data:", error);
            // Perfil privado o solo para amigos: se muestra como tal (antes salía «Usuario no encontrado»)
            if (error?.response?.status === 403 && id) {
               setIsRestricted(true);
               try {
                  const statusRes = await api.get(`/friendships/status/${id}`);
                  setFriendStatus(statusRes.data.status);
                  setFriendshipId(statusRes.data.friendshipId);
               } catch { /* sin estado de amistad */ }
            }
         } finally {
            setIsLoading(false);
         }
      };

      setIsRestricted(false);
      fetchProfile();
      if (isOwnProfile) {
         // fetchInvitations(); // Removed from profile
      }
   }, [id, user, isOwnProfile]);

   /* Removed fetchInvitations */

   const handleUpdateProfile = async () => {
      if (!profileUser) return;
      try {
         const response = await api.put(`/users/${profileUser.id}`, editData);
         // La respuesta no trae los contadores: se mezcla para no perderlos
         updateUser({ ...user!, ...response.data.user });
         setProfileUser((prev: any) => (prev ? { ...prev, ...response.data.user } : response.data.user));
         setIsEditing(false);
         showToast("Cambios guardados correctamente", "success");
      } catch (error) {
         console.error("Error updating profile:", error);
         showToast("Error al actualizar el perfil", "error");
      }
   };


   const handlePostToWall = async () => {
      if (!wallInput.trim() && !postImage) return;

      try {
         const formData = new FormData();
         let res;
         if (postImage) {
            formData.append('image', postImage);
            formData.append('caption', wallInput);
            res = await api.post('/photos', formData, {
               headers: { 'Content-Type': undefined }
            });
         } else {
            formData.append('content', wallInput);
            formData.append('type', 'status');
            res = await api.post('/posts', formData, {
               headers: { 'Content-Type': undefined }
            });
         }

         setWallPosts(prev => [res.data.post, ...prev]);
         setWallInput('');
         removeWallFile();
         showToast('Publicado con éxito', 'success');
      } catch (error) {
         console.error("Error posting to wall:", error);
         showToast(apiError(error, "Error al publicar"), "error");
      }
   };

   const handleAddFriend = async () => {
      if (!profileUser) return;
      try {
         const res = await api.post('/friendships/request', { friendId: profileUser.id });
         setFriendStatus('pending_sent');
         setFriendshipId(res.data.friendship.id);
         showToast("Solicitud de amistad enviada", "success");
      } catch (e) {
         console.error(e);
         showToast("Error al enviar solicitud", "error");
      }
   };

   const handleAcceptFriend = async () => {
      if (!friendshipId) return;
      try {
         await api.put(`/friendships/${friendshipId}/accept`);
         setFriendStatus('accepted');
         showToast("Ahora sois amigos", "success");
      } catch (e) {
         console.error(e);
         showToast("Error al aceptar solicitud", "error");
      }
   };

   const handleRemoveFriend = async () => {
      if (!friendshipId || !confirm(`¿Quitar a ${profileUser?.name} de tus amigos?`)) return;
      try {
         await api.delete(`/friendships/${friendshipId}`);
         setFriendStatus('none');
         setFriendshipId(null);
         showToast("Amigo eliminado", "info");
      } catch (e) {
         console.error(e);
         showToast("Error al eliminar amigo", "error");
      }
   };
   const handleDeletePost = async (postId: number) => {
      if (!window.confirm("¿Estás seguro de que quieres borrar esta publicación?")) return;

      try {
         await api.delete(`/posts/${postId}`);
         setWallPosts(prev => prev.filter(p => p.id !== postId));
         showToast("Publicación borrada", "success");
      } catch (error) {
         console.error("Error deleting post:", error);
         showToast("No se pudo borrar la publicación", "error");
      }
   };

   const handleDeleteAccount = async () => {
      if (!profileUser) return;
      if (!window.confirm("¡ATENCIÓN! ¿Estás COMPLETAMENTE seguro de que quieres eliminar tu cuenta? Esta acción no se puede deshacer y perderás todos tus datos.")) return;

      const confirmInput = window.prompt("Para confirmar, escribe 'ELIMINAR' en mayúsculas:");
      if (confirmInput !== 'ELIMINAR') {
         showToast("Confirmación incorrecta", "error");
         return;
      }

      try {
         await api.delete(`/users/${profileUser.id}`);
         showToast("Cuenta eliminada correctamente. Hasta pronto.", "info");
         logout();
         navigate('/');
      } catch (error) {
         console.error("Error deleting account:", error);
         showToast("Error al eliminar la cuenta", "error");
      }
   };

   const onCropComplete = (_croppedArea: any, croppedAreaPixels: any) => {
      setCroppedAreaPixels(croppedAreaPixels);
   };

   const createImage = (url: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
         const image = new Image();
         image.addEventListener('load', () => resolve(image));
         image.addEventListener('error', (error) => reject(error));
         image.setAttribute('crossOrigin', 'anonymous');
         image.src = url;
      });

   const getCroppedImg = async (imageSrc: string, pixelCrop: any): Promise<Blob | null> => {
      const image = await createImage(imageSrc);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) return null;

      canvas.width = pixelCrop.width;
      canvas.height = pixelCrop.height;

      ctx.drawImage(
         image,
         pixelCrop.x,
         pixelCrop.y,
         pixelCrop.width,
         pixelCrop.height,
         0,
         0,
         pixelCrop.width,
         pixelCrop.height
      );

      return new Promise((resolve) => {
         canvas.toBlob((blob) => {
            resolve(blob);
         }, 'image/jpeg');
      });
   };

   const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
         const reader = new FileReader();
         reader.readAsDataURL(e.target.files[0]);
         reader.onload = () => {
            setImageToCrop(reader.result as string);
         };
      }
   };

   const handleUploadCroppedAvatar = async () => {
      if (!imageToCrop || !croppedAreaPixels || !isOwnProfile) return;
      setIsUploading(true);

      try {
         const croppedImageBlob = await getCroppedImg(imageToCrop, croppedAreaPixels);
         if (!croppedImageBlob) throw new Error("Could not crop image");

         const formData = new FormData();
         formData.append('avatar', croppedImageBlob, 'avatar.jpg');

         const response = await api.post(`/users/${user!.id}/avatar`, formData, {
            headers: { 'Content-Type': undefined }
         });

         // La respuesta solo trae id/nombre/avatar: se mezcla para no perder el resto de datos
         const newAvatar = response.data.user.avatar;
         updateUser({ ...user!, avatar: newAvatar });
         setProfileUser((prev: any) => (prev ? { ...prev, avatar: newAvatar } : prev));
         setImageToCrop(null);
         showToast("Foto de perfil actualizada", "success");
      } catch (error) {
         console.error("Error uploading avatar:", error);
         showToast(apiError(error, "Error al subir la foto"), "error");
      } finally {
         setIsUploading(false);
      }
   };

   const [tab, setTab] = useState<Tab>('wall');
   useEffect(() => { setTab('wall'); }, [id]);

   if (isLoading) {
      return (
         <div aria-busy="true" aria-label="Cargando perfil">
            <div className="card p-5 flex gap-4 items-center"><div className="ft-skeleton w-24 h-24 !rounded-full" /><div className="flex-1"><div className="ft-skeleton h-6 w-1/2" /><div className="ft-skeleton h-4 w-1/3 mt-3" /></div></div>
            <div className="ft-skeleton h-40 w-full mt-4" />
         </div>
      );
   }

   if (isRestricted && !profileUser) {
      return (
         <div className="card">
            <EmptyState
               icon={<Lock size={28} />}
               title="Este perfil es privado"
               text="Solo sus amigos pueden ver su tablón, sus fotos y sus datos."
               action={
                  friendStatus === 'none' ? <button className="btn btn-primary" onClick={async () => {
                     try {
                        const res = await api.post('/friendships/request', { friendId: Number(id) });
                        setFriendStatus('pending_sent'); setFriendshipId(res.data.friendship.id);
                        showToast('Solicitud de amistad enviada', 'success');
                     } catch (e) { showToast(apiError(e, 'No se pudo enviar la solicitud'), 'error'); }
                  }}><UserPlus size={18} /> Enviar solicitud</button>
                  : friendStatus === 'pending_sent' ? <span className="pill">Solicitud enviada</span>
                  : friendStatus === 'pending_received' ? <button className="btn btn-primary" onClick={handleAcceptFriend}>Aceptar solicitud</button>
                  : undefined
               }
            />
         </div>
      );
   }

   if (!profileUser) {
      return <div className="card"><EmptyState title="No encontramos a esta persona" text="Puede que haya borrado su cuenta." action={<button className="btn btn-secondary" onClick={() => navigate('/people')}>Buscar gente</button>} /></div>;
   }

   const u = profileUser;
   const fullName = `${u.name} ${u.lastName || ''}`.trim();
   const facts = [
      u.location && { icon: <MapPin size={16} />, text: u.location },
      u.occupation && { icon: <Briefcase size={16} />, text: u.occupation },
      u.age && { icon: <Cake size={16} />, text: `${u.age} años` },
      u.relationshipStatus && { icon: <Heart size={16} />, text: u.relationshipStatus },
   ].filter(Boolean) as { icon: React.ReactNode; text: string }[];
   const counts = [
      { n: friends.length, label: friends.length === 1 ? 'amigo' : 'amigos', onClick: () => setTab('friends') },
      { n: u._count?.photos ?? 0, label: (u._count?.photos ?? 0) === 1 ? 'foto' : 'fotos', onClick: () => navigate(isOwnProfile ? '/profile/photos' : `/profile/photos/${u.id}`) },
      { n: wallPosts.length, label: wallPosts.length === 1 ? 'publicación' : 'publicaciones', onClick: () => setTab('wall') },
      ...(isOwnProfile ? [{ n: stats.visits, label: stats.visits === 1 ? 'visita' : 'visitas', onClick: () => setTab('about') }] : []),
   ];

   const actions = (() => {
      if (friendStatus === 'self') return <button onClick={() => { setEditData(u); setIsEditing(true); }} className="btn btn-secondary">Editar perfil</button>;
      if (friendStatus === 'none') return <button onClick={handleAddFriend} className="btn btn-primary"><UserPlus size={18} /> Añadir a amigos</button>;
      if (friendStatus === 'pending_sent') return <span className="pill h-10 px-4 text-[14px]">Solicitud enviada</span>;
      if (friendStatus === 'pending_received') return <button onClick={handleAcceptFriend} className="btn btn-primary"><Check size={18} /> Aceptar solicitud</button>;
      return (
         <>
            <button onClick={() => openChatWith(u)} className="btn btn-primary"><MessageCircle size={18} /> Mensaje</button>
            <button onClick={handleRemoveFriend} className="btn btn-secondary" title="Quitar de amigos"><Check size={18} /> Amigos</button>
         </>
      );
   })();

   return (
      <div className="pb-6">
         {/* Cabecera: la persona */}
         <section className="card p-5 sm:p-6" aria-label="Perfil">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
               <div className="relative self-start">
                  <Avatar src={u.avatar} name={u.name} lastName={u.lastName} size={104} className="!text-[36px]" />
                  {isOwnProfile && (
                     <label className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center cursor-pointer text-[var(--text)] hover:bg-[var(--raised)] transition-colors" title="Cambiar foto de perfil">
                        <Camera size={18} />
                        <span className="sr-only">Cambiar foto de perfil</span>
                        <input id="avatar-input" type="file" accept="image/*" className="sr-only" onChange={handleAvatarChange} disabled={isUploading} />
                     </label>
                  )}
               </div>
               <div className="min-w-0 flex-1">
                  <h1 className="text-[26px] sm:text-[30px] font-bold tracking-[-0.03em] leading-tight break-words">{fullName}</h1>
                  {u.status && <p className="text-[16px] text-[var(--muted)] mt-1 break-words">{u.status}</p>}
                  <ul className="flex flex-wrap gap-x-5 gap-y-1 mt-3">
                     {counts.map(c => (
                        <li key={c.label}>
                           <button onClick={c.onClick} className="text-[14px] text-[var(--muted)] hover:text-[var(--text)]">
                              <b className="text-[var(--text)] font-semibold tabular">{c.n}</b> {c.label}
                           </button>
                        </li>
                     ))}
                  </ul>
               </div>
               <div className="flex flex-wrap gap-2 sm:self-start">{actions}</div>
            </div>
            {u.bio && <p className="text-[15px] leading-relaxed mt-5 whitespace-pre-line">{u.bio}</p>}
            {facts.length > 0 && (
               <ul className="flex flex-wrap gap-x-5 gap-y-2 mt-4">
                  {facts.map(f => <li key={f.text} className="flex items-center gap-1.5 meta">{f.icon}{f.text}</li>)}
               </ul>
            )}
         </section>

         {/* Pestañas */}
         <div className="tabs mt-5 px-1" role="tablist" aria-label="Secciones del perfil">
            <button role="tab" className="tab" aria-selected={tab === 'wall'} onClick={() => setTab('wall')}>Tablón</button>
            <button role="tab" className="tab" aria-selected={false} onClick={() => navigate(isOwnProfile ? '/profile/photos' : `/profile/photos/${u.id}`)}>Fotos</button>
            <button role="tab" className="tab" aria-selected={tab === 'friends'} onClick={() => setTab('friends')}>Amigos <span className="tabular text-[var(--faint)]">{friends.length}</span></button>
            <button role="tab" className="tab" aria-selected={tab === 'about'} onClick={() => setTab('about')}>Información</button>
         </div>

         <div className="mt-4">
            {tab === 'wall' && (
               <div className="flex flex-col gap-4">
                  {isOwnProfile && (
                     <section className="card p-4" aria-label="Escribir en tu tablón">
                        <label htmlFor="wall-input" className="sr-only">Escribe en tu tablón</label>
                        <textarea
                           id="wall-input"
                           className="w-full bg-transparent outline-none resize-none text-[16px] leading-snug placeholder:text-[var(--faint)] min-h-[44px]"
                           placeholder="Escribe algo en tu tablón…"
                           rows={2}
                           value={wallInput}
                           onChange={(e) => setWallInput(e.target.value)}
                        />
                        {wallPreviewUrl && (
                           <div className="relative mt-2 inline-block">
                              <img src={wallPreviewUrl} alt="Foto que vas a publicar" className="max-h-[220px] rounded-[var(--radius-media)] object-cover" />
                              <button onClick={removeWallFile} aria-label="Quitar la foto" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"><X size={16} /></button>
                           </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                           <input type="file" id="post-image" accept="image/*" className="hidden" onChange={handleWallFileChange} />
                           <button onClick={() => document.getElementById('post-image')?.click()} className="btn btn-ghost btn-sm -ml-3"><ImagePlus size={18} /> Foto</button>
                           <button onClick={handlePostToWall} disabled={!wallInput.trim() && !postImage} className="btn btn-primary">Publicar</button>
                        </div>
                     </section>
                  )}
                  {wallPosts.length === 0 ? (
                     <div className="card"><EmptyState title={isOwnProfile ? 'Tu tablón está vacío' : `${u.name} aún no ha publicado nada`} text={isOwnProfile ? 'Lo que publiques aparecerá aquí y en el muro de tus amigos.' : undefined} /></div>
                  ) : wallPosts.map(post => (
                     <PostCard
                        key={post.id}
                        post={{ ...post, user: post.user || u }}
                        isOwn={post.userId === user?.id}
                        onLike={async (pid) => {
                           try {
                              const { data } = await api.post(`/posts/${pid}/like`);
                              setWallPosts(prev => prev.map(p => p.id === pid ? { ...p, likedByMe: data.liked, _count: { ...p._count!, likes: (p._count?.likes || 0) + (data.liked ? 1 : -1) } } : p));
                           } catch { /* sin cambios */ }
                        }}
                        onDelete={handleDeletePost}
                     />
                  ))}
               </div>
            )}

            {tab === 'friends' && (
               friends.length === 0 ? (
                  <div className="card"><EmptyState icon={<Users size={28} />} title={isOwnProfile ? 'Aún no tienes amigos' : `${u.name} aún no tiene amigos`} /></div>
               ) : (
                  <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                     {friends.map(f => (
                        <li key={f.id}>
                           <button onClick={() => navigate(`/profile/${f.id}`)} className="card w-full p-4 flex flex-col items-center text-center gap-2 hover:bg-[var(--raised)] transition-colors">
                              <Avatar src={f.avatar} name={f.name} lastName={f.lastName} size={64} />
                              <span className="text-[14px] font-semibold leading-tight">{f.name} {f.lastName}</span>
                              {f.location && <span className="meta -mt-1">{f.location}</span>}
                           </button>
                        </li>
                     ))}
                  </ul>
               )
            )}

            {tab === 'about' && (
               <div className="flex flex-col gap-4">
                  <section className="card p-5" aria-labelledby="about-title">
                     <h2 id="about-title" className="section-title mb-3">Información</h2>
                     <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-[15px]">
                        <dt className="text-[var(--muted)]">Sexo</dt><dd>{u.gender || '—'}</dd>
                        <dt className="text-[var(--muted)]">Edad</dt><dd>{u.age ? `${u.age} años` : '—'}</dd>
                        <dt className="text-[var(--muted)]">Situación</dt><dd>{u.relationshipStatus || '—'}</dd>
                        <dt className="text-[var(--muted)]">Vive en</dt><dd>{u.location || '—'}</dd>
                        <dt className="text-[var(--muted)]">Ocupación</dt><dd>{u.occupation || '—'}</dd>
                        {u.createdAt && <><dt className="text-[var(--muted)]">En Fourtty desde</dt><dd>{new Date(u.createdAt).toLocaleDateString('es', { month: 'long', year: 'numeric' })}</dd></>}
                     </dl>
                  </section>
                  {isOwnProfile && (
                     <section className="card p-5" aria-labelledby="visitors-title">
                        <div className="flex items-baseline justify-between">
                           <h2 id="visitors-title" className="section-title">Quién ha visitado tu perfil</h2>
                           <span className="meta tabular">{stats.visits} en total</span>
                        </div>
                        {recentVisitors.length === 0 ? <p className="meta mt-2">Nadie todavía.</p> : (
                           <ul className="mt-2">
                              {recentVisitors.map(v => (
                                 <li key={v.id}><button className="row -mx-3" onClick={() => navigate(`/profile/${v.id}`)}><Avatar src={v.avatar} name={v.name} lastName={v.lastName} size={36} /><span className="text-[14px] font-medium">{v.name} {v.lastName}</span></button></li>
                              ))}
                           </ul>
                        )}
                     </section>
                  )}
               </div>
            )}
         </div>

         {/* Editar perfil */}
         <AnimatePresence>
            {isEditing && (
               <Dialog
                  title="Editar perfil"
                  onClose={() => setIsEditing(false)}
                  footer={<><button className="btn btn-ghost" onClick={() => setIsEditing(false)}>Cancelar</button><button className="btn btn-primary" onClick={handleUpdateProfile}>Guardar cambios</button></>}
               >
                  <div className="grid grid-cols-2 gap-3">
                     <div><label className="field-label" htmlFor="e-name">Nombre</label><input id="e-name" className="field" value={editData.name || ''} onChange={e => setEditData({ ...editData, name: e.target.value })} /></div>
                     <div><label className="field-label" htmlFor="e-last">Apellidos</label><input id="e-last" className="field" value={editData.lastName || ''} onChange={e => setEditData({ ...editData, lastName: e.target.value })} /></div>
                  </div>
                  <div className="mt-4"><label className="field-label" htmlFor="e-status">Estado</label><input id="e-status" className="field" maxLength={140} placeholder="¿Qué tal estás?" value={editData.status || ''} onChange={e => setEditData({ ...editData, status: e.target.value })} /></div>
                  <div className="mt-4"><label className="field-label" htmlFor="e-bio">Sobre ti</label><textarea id="e-bio" className="field" rows={3} maxLength={1000} value={editData.bio || ''} onChange={e => setEditData({ ...editData, bio: e.target.value })} /></div>
                  <div className="mt-4">
                     <span className="field-label">Sexo</span>
                     <LiquidSegmented items={['Sin indicar', 'Hombre', 'Mujer']} selected={Math.max(0, ['', 'Hombre', 'Mujer'].indexOf(editData.gender || ''))} onSelect={(i) => setEditData({ ...editData, gender: ['', 'Hombre', 'Mujer'][i] })} accent={ACCENT[theme]} onAccent="#ffffff" content={contentFor(theme)} height={38} glass={glassFor(theme)} />
                  </div>
                  <div className="mt-4">
                     <span className="field-label">Edad: <span className="tabular">{editData.age || '—'}</span></span>
                     <LiquidSlider value={editData.age || 18} min={14} max={80} step={1} accent={ACCENT[theme]} track={theme === 'dark' ? '#262628' : '#ece3e7'} format={(v) => `${v} años`} label="Edad" onChange={(v) => setEditData({ ...editData, age: v })} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                     <div>
                        <label className="field-label" htmlFor="e-rel">Situación sentimental</label>
                        <select id="e-rel" className="field" value={editData.relationshipStatus || ''} onChange={e => setEditData({ ...editData, relationshipStatus: e.target.value })}>
                           <option value="">Sin indicar</option>
                           {RELATIONSHIP.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                     </div>
                     <div><label className="field-label" htmlFor="e-loc">Vive en</label><input id="e-loc" className="field" placeholder="Ciudad" value={editData.location || ''} onChange={e => setEditData({ ...editData, location: e.target.value })} /></div>
                  </div>
                  <div className="mt-4"><label className="field-label" htmlFor="e-occ">Ocupación</label><input id="e-occ" className="field" placeholder="Estudias, trabajas…" value={editData.occupation || ''} onChange={e => setEditData({ ...editData, occupation: e.target.value })} /></div>
                  <div className="mt-5">
                     <span className="field-label">Quién puede ver tu perfil</span>
                     <LiquidSegmented items={['Todo el mundo', 'Amigos', 'Solo yo']} selected={Math.max(0, PRIVACY_VALUES.indexOf(editData.privacy || 'public'))} onSelect={(i) => setEditData({ ...editData, privacy: PRIVACY_VALUES[i] })} accent={ACCENT[theme]} onAccent="#ffffff" content={contentFor(theme)} height={38} glass={glassFor(theme)} />
                     <p className="field-help">Afecta a tu tablón, tus fotos y tus datos.</p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-[var(--border)]">
                     <p className="text-[14px] font-semibold">Eliminar la cuenta</p>
                     <p className="meta mt-1">Se borran tus publicaciones, fotos y mensajes. No se puede deshacer.</p>
                     <button className="btn btn-danger mt-3" onClick={handleDeleteAccount}>Eliminar mi cuenta</button>
                  </div>
               </Dialog>
            )}
         </AnimatePresence>

         {/* Recortar la foto de perfil */}
         <AnimatePresence>
            {imageToCrop && (
               <Dialog
                  title="Recorta tu foto"
                  onClose={() => setImageToCrop(null)}
                  busy={isUploading}
                  width={480}
                  footer={<><button className="btn btn-ghost" onClick={() => setImageToCrop(null)} disabled={isUploading}>Cancelar</button><button className="btn btn-primary" onClick={handleUploadCroppedAvatar} disabled={isUploading}>{isUploading ? 'Subiendo…' : 'Guardar foto'}</button></>}
               >
                  <div className="relative w-full aspect-square rounded-[var(--radius-media)] overflow-hidden bg-black">
                     <Cropper image={imageToCrop} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false} onCropChange={setCrop} onCropComplete={onCropComplete} onZoomChange={setZoom} />
                  </div>
                  <div className="mt-4">
                     <span className="field-label">Zoom</span>
                     <LiquidSlider value={zoom} min={1} max={3} step={0.1} accent={ACCENT[theme]} track={theme === 'dark' ? '#262628' : '#ece3e7'} format={(v) => `×${v.toFixed(1)}`} label="Zoom" onInput={setZoom} />
                  </div>
               </Dialog>
            )}
         </AnimatePresence>
      </div>
   );
};

export default Profile;
