import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, SendHorizontal, Check, CheckCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { User } from '../types';
import api from '../api';
import { Avatar } from './ui';

const dayLabel = (d: Date) => {
   const today = new Date();
   const y = new Date(); y.setDate(today.getDate() - 1);
   if (d.toDateString() === today.toDateString()) return 'Hoy';
   if (d.toDateString() === y.toDateString()) return 'Ayer';
   return d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
};

/** Una conversación: ocupa todo su contenedor (panel derecho en escritorio, pantalla en el móvil). */
export const ChatWindow = ({
   friend,
   onClose,
   currentUser,
   isOnline = false,
}: {
   friend: User,
   onClose: () => void,
   currentUser: User,
   isOnline?: boolean,
}) => {
   const navigate = useNavigate();
   const { socket } = useSocket();
   const [messages, setMessages] = useState<any[]>([]);
   const [inputText, setInputText] = useState('');
   const [isFriendTyping, setIsFriendTyping] = useState(false);
   const [sendError, setSendError] = useState<string | null>(null);
   const [isSending, setIsSending] = useState(false);
   const scrollRef = React.useRef<HTMLDivElement>(null);


   useEffect(() => {
      fetchMessages();

      if (!socket) return;

      const handleNewMessage = (message: any) => {
         if (message.senderId === friend.id || message.receiverId === friend.id) {
            // Evitar duplicados (el mensaje puede llegar por el ack y por message_sent)
            setMessages(prev => (prev.some(m => m.id === message.id) ? prev : [...prev, message]));
            // If message is from friend, mark as read immediately since chat is open
            if (message.senderId === friend.id) {
               socket.emit('mark_messages_read', { senderId: friend.id });
            }
         }
      };

      const handleMessagesRead = (data: { readerId: number }) => {
         if (data.readerId === friend.id) {
            setMessages(prev => prev.map(msg =>
               msg.senderId === currentUser.id ? { ...msg, read: true } : msg
            ));
         }
      };

      const handleTyping = (data: { senderId: number }) => {
         if (data.senderId === friend.id) setIsFriendTyping(true);
      };

      const handleStopTyping = (data: { senderId: number }) => {
         if (data.senderId === friend.id) setIsFriendTyping(false);
      };

      socket.on('new_message', handleNewMessage);
      socket.on('message_sent', handleNewMessage);
      socket.on('messages_read', handleMessagesRead);
      socket.on('user_typing', handleTyping);
      socket.on('user_stop_typing', handleStopTyping);

      // Initial mark as read when opening chat
      socket.emit('mark_messages_read', { senderId: friend.id });

      return () => {
         socket.off('new_message', handleNewMessage);
         socket.off('message_sent', handleNewMessage);
         socket.off('messages_read', handleMessagesRead);
         socket.off('user_typing', handleTyping);
         socket.off('user_stop_typing', handleStopTyping);
      };
   }, [friend.id, socket]);

   useEffect(() => {
      if (scrollRef.current) {
         scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
   }, [messages, isFriendTyping]);

   const fetchMessages = async () => {
      try {
         const res = await api.get(`/messages/${friend.id}`);
         setMessages(res.data.messages);
      } catch (e) {
         console.error(e);
      }
   };

   const handleSend = async (e?: React.FormEvent) => {
      e?.preventDefault();
      const text = inputText.trim();
      if (!text || isSending) return;

      if (!socket || !socket.connected) {
         setSendError('Sin conexión. Inténtalo de nuevo en unos segundos.');
         return;
      }

      setIsSending(true);
      setSendError(null);
      // El servidor confirma si el mensaje se ha guardado; si no, el texto se conserva
      socket.timeout(8000).emit(
         'send_message',
         { recipientId: friend.id, content: text },
         (err: Error | null, res?: { ok: boolean; error?: string; message?: any }) => {
            setIsSending(false);
            if (err || !res?.ok) {
               setSendError(res?.error || 'No se pudo enviar el mensaje');
               return;
            }
            setInputText(current => (current.trim() === text ? '' : current));
            if (res.message) {
               setMessages(prev => (prev.some(m => m.id === res.message.id) ? prev : [...prev, res.message]));
            }
         }
      );
      socket.emit('stop_typing', { recipientId: friend.id });
   };

   const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setInputText(e.target.value);
      if (socket) {
         if (e.target.value.length > 0) {
            socket.emit('typing', { recipientId: friend.id });
         } else {
            socket.emit('stop_typing', { recipientId: friend.id });
         }
      }
   };

   return (
      <div className="flex flex-col h-full min-h-0">
         {/* Cabecera: con quién hablas */}
         <div className="flex items-center gap-3 px-3 sm:px-5 h-[64px] border-b border-[var(--border)] shrink-0">
            <button onClick={onClose} className="icon-btn lg:hidden -ml-1" aria-label="Volver a la lista"><ArrowLeft size={20} /></button>
            <Avatar src={friend.avatar} name={friend.name} lastName={friend.lastName} size={40} online={isOnline} onClick={() => navigate(`/profile/${friend.id}`)} />
            <div className="min-w-0 flex-1">
               <button onClick={() => navigate(`/profile/${friend.id}`)} className="block text-[15px] font-semibold truncate hover:underline">{friend.name} {friend.lastName}</button>
               <p className="meta">{isFriendTyping ? 'Escribiendo…' : isOnline ? 'Conectado' : 'Desconectado'}</p>
            </div>
         </div>

         {/* Mensajes */}
         <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-5 py-4 flex flex-col gap-1.5" aria-live="polite">
            {messages.length === 0 && !isFriendTyping && (
               <div className="m-auto text-center max-w-[260px]">
                  <Avatar src={friend.avatar} name={friend.name} lastName={friend.lastName} size={72} className="mx-auto" />
                  <p className="text-[15px] font-semibold mt-3">{friend.name} {friend.lastName}</p>
                  <p className="meta mt-1">Aún no habéis hablado. Escríbele lo primero.</p>
               </div>
            )}

            {messages.map((msg, idx) => {
               const isMe = msg.senderId === currentUser.id;
               const d = new Date(msg.createdAt);
               const prev = messages[idx - 1];
               const newDay = !prev || new Date(prev.createdAt).toDateString() !== d.toDateString();
               const sameAsPrev = prev && prev.senderId === msg.senderId && !newDay;
               return (
                  <React.Fragment key={msg.id ?? idx}>
                     {newDay && <p className="text-center meta my-3 first-letter:uppercase">{dayLabel(d)}</p>}
                     <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${sameAsPrev ? '' : 'mt-1.5'}`}>
                        <div className={`max-w-[78%] px-3.5 py-2 rounded-[20px] ${isMe ? 'bg-[var(--accent)] text-[var(--on-accent)] rounded-br-md' : 'bg-[var(--raised)] text-[var(--text)] rounded-bl-md'}`}>
                           <p className="text-[15px] leading-snug whitespace-pre-line break-words">{msg.content}</p>
                           <p className={`flex items-center justify-end gap-1 text-[11px] mt-0.5 ${isMe ? 'opacity-75' : 'text-[var(--muted)]'}`}>
                              <span className="tabular">{d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</span>
                              {isMe && (msg.read ? <CheckCheck size={14} aria-label="Leído" /> : <Check size={14} aria-label="Enviado" />)}
                           </p>
                        </div>
                     </div>
                  </React.Fragment>
               );
            })}

            {isFriendTyping && (
               <div className="flex justify-start mt-1.5">
                  <div className="bg-[var(--raised)] rounded-[20px] rounded-bl-md px-4 py-3 flex gap-1" aria-label="Escribiendo">
                     {[0, 0.2, 0.4].map(delay => (
                        <motion.span key={delay} className="w-1.5 h-1.5 rounded-full bg-[var(--muted)]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2, delay }} />
                     ))}
                  </div>
               </div>
            )}
         </div>

         {/* Escribir */}
         <div className="px-3 sm:px-5 py-3 border-t border-[var(--border)] shrink-0">
            {sendError && <p className="text-[13px] text-[var(--negative)] mb-2" role="alert">{sendError}</p>}
            <form onSubmit={handleSend} className="flex items-center gap-2">
               <label htmlFor="chat-input" className="sr-only">Mensaje para {friend.name}</label>
               <input
                  id="chat-input"
                  type="text"
                  className="field !rounded-full !bg-[var(--raised)] !border-transparent focus:!bg-[var(--surface)] focus:!border-[var(--accent)]"
                  value={inputText}
                  maxLength={2000}
                  onChange={handleInputChange}
                  onBlur={() => socket?.emit('stop_typing', { recipientId: friend.id })}
                  placeholder={`Mensaje para ${friend.name}`}
                  aria-label={`Mensaje para ${friend.name}`}
                  autoComplete="off"
               />
               <button type="submit" disabled={!inputText.trim() || isSending} aria-label="Enviar mensaje" className="w-11 h-11 shrink-0 rounded-full bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center disabled:opacity-40 transition-[opacity,transform] active:scale-95">
                  <SendHorizontal size={19} />
               </button>
            </form>
         </div>
      </div>
   );
};

/** Abre la conversación con alguien desde cualquier parte (perfil, amigos). */
export const openChatWith = (user: User) =>
   window.dispatchEvent(new CustomEvent<User>('fourtty:open-chat', { detail: user }));

/** Lleva a la bandeja de mensajes con esa conversación abierta. */
export const ChatHost: React.FC = () => {
   const navigate = useNavigate();
   useEffect(() => {
      const open = (e: Event) => navigate('/messages', { state: { chatWith: (e as CustomEvent<User>).detail } });
      window.addEventListener('fourtty:open-chat', open);
      return () => window.removeEventListener('fourtty:open-chat', open);
   }, [navigate]);
   return null;
};
