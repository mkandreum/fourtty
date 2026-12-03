import api from '../api';

/**
 * Abre en el visor la foto de un post del muro.
 * Antes se abría con el id del post como si fuera el de la foto, así que los
 * "me mola", comentarios y etiquetas del visor iban a otra foto (o fallaban).
 * Ahora se busca la foto real en la galería del autor por su URL.
 */
export const openPostPhoto = async (post: any, displayUrl: string, openPhoto: (photo: any, playlist: any[]) => void) => {
  const fallback = {
    id: post.id,
    url: displayUrl,
    userId: post.userId,
    createdAt: post.createdAt,
    user: post.user,
    _count: post._count,
    photoTags: [],
  } as any;
  try {
    const res = await api.get(`/photos/user/${post.userId}`);
    const photos = (res.data.photos || []).map((p: any) => ({ ...p, user: p.user || post.user }));
    const photo = photos.find((p: any) => p.url === post.image);
    if (photo) {
      openPhoto(photo, photos);
      return;
    }
  } catch {
    // perfil privado o sin galería: se abre la imagen sin acciones de foto
  }
  openPhoto(fallback, [fallback]);
};
