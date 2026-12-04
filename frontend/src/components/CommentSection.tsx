import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { SendHorizontal } from 'lucide-react';
import api, { apiError } from '../api';
import { Comment } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { menuRef } from './LiquidUI';
import { glassFor, icons } from '../liquid';
import { Avatar, timeAgo } from './ui';

interface CommentSectionProps {
    postId?: number;
    photoId?: number;
    initialCommentsCount: number;
    isPhoto?: boolean;
    /** Cada vez que cambia, se abren los comentarios y se enfoca la caja (botón «Comentar»). */
    openSignal?: number;
    onCountChange?: (n: number) => void;
}

// Solo la palabra tras la @ (antes se coloreaba toda la frase)
const MENTION = /(@[\p{L}\d_]+)/gu;

const CommentSection: React.FC<CommentSectionProps> = ({ postId, photoId, initialCommentsCount, isPhoto, openSignal, onCountChange }) => {
    const { user } = useAuth();
    const { theme } = useTheme();
    const navigate = useNavigate();
    const [comments, setComments] = useState<Comment[]>([]);
    const [commentCount, setCommentCount] = useState(initialCommentsCount);
    const [isExpanded, setIsExpanded] = useState(!!isPhoto);
    const [isLoading, setIsLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [sending, setSending] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const endpoint = isPhoto ? `/comments/photo/${photoId}` : `/comments/post/${postId}`;

    const fetchComments = async () => {
        setIsLoading(true);
        try {
            const response = await api.get(endpoint);
            setComments(response.data.comments);
            setLoaded(true);
        } catch (error) {
            console.error('Error fetching comments:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { if (isPhoto) fetchComments(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [photoId]);
    useEffect(() => { onCountChange?.(commentCount); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [commentCount]);

    useEffect(() => {
        if (!openSignal) return;
        if (!loaded && commentCount > 0) fetchComments();
        setIsExpanded(true);
        setTimeout(() => inputRef.current?.focus(), 60);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openSignal]);

    const expand = () => {
        if (!loaded) fetchComments();
        setIsExpanded(true);
    };

    const handleToggleCommentLike = async (commentId: number) => {
        try {
            const { data } = await api.post(`/comments/${commentId}/like`);
            setComments(prev => prev.map(c => c.id === commentId
                ? { ...c, isLiked: data.liked, likeCount: data.liked ? (c.likeCount || 0) + 1 : Math.max(0, (c.likeCount || 0) - 1) }
                : c));
        } catch (error) {
            console.error('Error toggling comment like:', error);
        }
    };

    const handleDeleteComment = async (commentId: number) => {
        if (!window.confirm('¿Borrar este comentario?')) return;
        try {
            await api.delete(`/comments/${commentId}`);
            setComments(prev => prev.filter(c => c.id !== commentId));
            setCommentCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            alert(apiError(error, 'No se pudo borrar el comentario'));
        }
    };

    const handleSubmitComment = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = newComment.trim();
        if (!text || sending) return;
        setSending(true);
        try {
            const { data } = await api.post(endpoint, { content: text });
            setComments(prev => [...prev, data.comment]);
            setCommentCount(prev => prev + 1);
            setNewComment('');
            setLoaded(true);
            setIsExpanded(true);
        } catch (error) {
            alert(apiError(error, 'No se pudo publicar el comentario'));
        } finally {
            setSending(false);
        }
    };

    const renderContent = (content: string) =>
        content.split(MENTION).map((part, i) =>
            part.startsWith('@')
                ? <span key={i} className="font-semibold text-[var(--accent)]">{part}</span>
                : <React.Fragment key={i}>{part}</React.Fragment>
        );

    return (
        <div>
            {!isExpanded && commentCount > 0 && (
                <button onClick={expand} className="text-[14px] text-[var(--muted)] hover:text-[var(--text)] py-1 transition-colors">
                    {commentCount === 1 ? 'Ver el comentario' : `Ver los ${commentCount} comentarios`}
                </button>
            )}

            {isExpanded && (
                <div className="flex flex-col gap-3">
                    {isLoading && <p className="meta">Cargando comentarios…</p>}
                    {comments.map(comment => (
                        <div
                            key={comment.id}
                            className="flex gap-2.5"
                            ref={menuRef([
                                { label: comment.isLiked ? 'Ya no me mola' : 'Me mola', icon: icons.heart, onSelect: () => handleToggleCommentLike(comment.id) },
                                { label: 'Responder', icon: icons.comment, onSelect: () => { setNewComment(`@${comment.user.name} `); inputRef.current?.focus(); } },
                                ...(comment.userId === user?.id ? [{ label: 'Borrar', icon: icons.trash, destructive: true, onSelect: () => handleDeleteComment(comment.id) }] : []),
                            ], { glass: glassFor(theme) })}
                        >
                            <Avatar src={comment.user.avatar} name={comment.user.name} lastName={comment.user.lastName} size={32} onClick={() => navigate(`/profile/${comment.userId}`)} />
                            <div className="min-w-0 flex-1">
                                <div className="inline-block max-w-full rounded-2xl rounded-tl-md bg-[var(--raised)] px-3 py-2">
                                    <button onClick={() => navigate(`/profile/${comment.userId}`)} className="text-[13px] font-semibold hover:underline">
                                        {comment.user.name} {comment.user.lastName}
                                    </button>
                                    <p className="text-[14px] leading-snug break-words">{renderContent(comment.content)}</p>
                                </div>
                                <div className="flex items-center gap-3 mt-1 pl-1 text-[12px] text-[var(--muted)]">
                                    <span>{timeAgo(comment.createdAt)}</span>
                                    <button onClick={() => handleToggleCommentLike(comment.id)} className={`font-semibold hover:underline ${comment.isLiked ? 'text-[var(--accent)]' : ''}`}>
                                        Me mola{comment.likeCount ? <span className="tabular"> · {comment.likeCount}</span> : null}
                                    </button>
                                    <button onClick={() => { setNewComment(`@${comment.user.name} `); inputRef.current?.focus(); }} className="font-semibold hover:underline">Responder</button>
                                    {comment.userId === user?.id && (
                                        <button onClick={() => handleDeleteComment(comment.id)} className="font-semibold hover:underline">Borrar</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {isExpanded && (
                <form onSubmit={handleSubmitComment} className="flex items-center gap-2.5 mt-3">
                    <Avatar src={user?.avatar} name={user?.name} lastName={user?.lastName} size={32} />
                    <div className="relative flex-1">
                        <label htmlFor={`c-${postId ?? photoId}`} className="sr-only">Escribe un comentario</label>
                        <input
                            id={`c-${postId ?? photoId}`}
                            ref={inputRef}
                            className="field !min-h-[40px] !rounded-full !py-2 pr-11 !bg-[var(--raised)] !border-transparent focus:!bg-[var(--surface)] focus:!border-[var(--accent)]"
                            placeholder="Escribe un comentario…"
                            value={newComment}
                            maxLength={2000}
                            onChange={(e) => setNewComment(e.target.value)}
                        />
                        <button
                            type="submit"
                            disabled={!newComment.trim() || sending}
                            aria-label="Publicar comentario"
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[var(--accent)] disabled:text-[var(--faint)] hover:bg-[var(--accent-soft)] transition-colors"
                        >
                            <SendHorizontal size={18} />
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default CommentSection;
