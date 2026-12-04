import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Post } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { usePhotoModal } from '../contexts/PhotoModalContext';
import { openPostPhoto } from '../utils/openPostPhoto';
import CommentSection from './CommentSection';
import { menuRef } from './LiquidUI';
import { glassFor, icons } from '../liquid';
import { Avatar, assetUrl, timeAgo } from './ui';

const youtubeId = (url: string) =>
  url.match(/(?:youtube\.com\/(?:[^/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];

/** Una publicación: autor, texto, foto o vídeo, «Me mola», comentarios. */
const PostCard: React.FC<{
  post: Post;
  isOwn: boolean;
  onLike: (id: number) => void;
  onDelete: (id: number) => void;
}> = ({ post, isOwn, onLike, onDelete }) => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { openPhoto } = usePhotoModal();
  const [openSignal, setOpenSignal] = useState(0);
  const [comments, setComments] = useState(post._count?.comments ?? 0);
  const likes = post._count?.likes || 0;
  const src = assetUrl(post.image) || '';
  const yt = post.type === 'video' && post.videoUrl ? youtubeId(post.videoUrl) : undefined;
  const showText = post.content && !(post.type === 'photo' && /^compartió una foto$/i.test(post.content));
  const bigText = post.type === 'status' && (post.content?.length || 0) < 90;

  return (
    <motion.article
      layout="position"
      className="card ft-post overflow-hidden"
      aria-label={`Publicación de ${post.user.name}`}
      ref={menuRef([
        { label: post.likedByMe ? 'Ya no me mola' : 'Me mola', icon: icons.heart, onSelect: () => onLike(post.id) },
        { label: `Ver perfil de ${post.user.name}`, icon: icons.user, onSelect: () => navigate(`/profile/${post.userId}`) },
        ...(isOwn ? [{ label: 'Borrar', icon: icons.trash, destructive: true, onSelect: () => onDelete(post.id) }] : []),
      ], { glass: glassFor(theme) })}
    >
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar src={post.user.avatar} name={post.user.name} lastName={post.user.lastName} size={44} onClick={() => navigate(`/profile/${post.user.id}`)} />
        <div className="min-w-0 flex-1">
          <button onClick={() => navigate(`/profile/${post.user.id}`)} className="block text-[15px] font-semibold truncate hover:underline">
            {post.user.name} {post.user.lastName}
          </button>
          <time dateTime={post.createdAt} className="meta">{timeAgo(post.createdAt)}</time>
        </div>
        {isOwn && (
          <button onClick={() => onDelete(post.id)} className="icon-btn -mr-2" aria-label="Borrar publicación" title="Borrar">
            <Trash2 size={18} />
          </button>
        )}
      </header>

      {showText && (
        <p className={`px-4 mt-3 whitespace-pre-line break-words ${bigText ? 'text-[19px] leading-snug tracking-[-0.01em]' : 'text-[16px] leading-relaxed'}`}>
          {post.content}
        </p>
      )}

      {yt && (
        <div className="mt-3 aspect-video bg-black">
          <iframe
            className="w-full h-full"
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title={`Vídeo de ${post.user.name}`}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      )}

      {post.type === 'photo' && post.image && (
        <button type="button" className="block w-full mt-3 bg-[var(--raised)]" onClick={() => openPostPhoto(post, src, openPhoto)} aria-label="Ver la foto">
          <img src={src} loading="lazy" alt={showText ? post.content : `Foto de ${post.user.name}`} className="w-full max-h-[620px] object-cover" />
        </button>
      )}

      <div className="flex items-center gap-1 px-2 pt-2">
        <button onClick={() => onLike(post.id)} aria-pressed={!!post.likedByMe} className={`btn btn-ghost btn-sm !px-3 ${post.likedByMe ? '!text-[var(--accent)]' : ''}`}>
          <motion.span
            key={post.likedByMe ? 'on' : 'off'}
            initial={post.likedByMe ? { scale: 0.6 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 14 }}
            className="inline-flex"
          >
            <Heart size={19} fill={post.likedByMe ? 'currentColor' : 'none'} />
          </motion.span>
          <span>Me mola</span>
          {likes > 0 && <span className="tabular">{likes}</span>}
        </button>
        <button onClick={() => setOpenSignal(n => n + 1)} className="btn btn-ghost btn-sm !px-3">
          <MessageCircle size={19} />
          <span>Comentar</span>
          {comments > 0 && <span className="tabular">{comments}</span>}
        </button>
      </div>

      <div className="px-4 pb-4 pt-1">
        <CommentSection postId={post.id} initialCommentsCount={post._count?.comments || 0} openSignal={openSignal} onCountChange={setComments} />
      </div>
    </motion.article>
  );
};

export default PostCard;
