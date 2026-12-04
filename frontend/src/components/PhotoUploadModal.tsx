import React, { useState, useEffect } from 'react';
import { Check, Search } from 'lucide-react';
import Dialog from './Dialog';
import { Avatar } from './ui';
import api, { apiError } from '../api';
import { useToast } from '../contexts/ToastContext';

interface PhotoUploadModalProps {
   file: File;
   onClose: () => void;
   onSuccess: () => void;
}

const PhotoUploadModal: React.FC<PhotoUploadModalProps> = ({ file, onClose, onSuccess }) => {
   const { showToast } = useToast();
   const [preview, setPreview] = useState<string>('');
   const [caption, setCaption] = useState('');
   const [initialComment, setInitialComment] = useState('');
   const [isSubmitting, setIsSubmitting] = useState(false);

   // Tagging
   const [friends, setFriends] = useState<any[]>([]);
   const [selectedTags, setSelectedTags] = useState<number[]>([]);
   const [tagSearch, setTagSearch] = useState('');

   useEffect(() => {
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(file);

      fetchFriends();
   }, [file]);

   const fetchFriends = async () => {
      try {
         const res = await api.get('/friendships');
         setFriends(res.data.friends);
      } catch (e) {
         console.error(e);
      }
   };

   const handleToggleTag = (id: number) => {
      if (selectedTags.includes(id)) {
         setSelectedTags(prev => prev.filter(tid => tid !== id));
      } else {
         setSelectedTags(prev => [...prev, id]);
      }
   };

   const handleSubmit = async () => {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append('image', file);
      formData.append('caption', caption);
      formData.append('tags', JSON.stringify(selectedTags));
      formData.append('initialComment', initialComment);

      try {
         await api.post('/photos', formData, {
            headers: { 'Content-Type': undefined }
         });
         showToast('¡Foto subida correctamente!', 'success');
         onSuccess();
         onClose();
      } catch (error) {
         console.error(error);
         showToast(apiError(error, 'Error al subir la foto'), 'error');
      } finally {
         setIsSubmitting(false);
      }
   };

   const filteredFriends = friends.filter(f =>
      `${f.name} ${f.lastName || ''}`.toLowerCase().includes(tagSearch.toLowerCase())
   );

   return (
      <Dialog
         title="Subir foto"
         onClose={onClose}
         busy={isSubmitting}
         width={760}
         footer={<>
            <button className="btn btn-ghost" onClick={onClose} disabled={isSubmitting}>Cancelar</button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={isSubmitting || !preview}>{isSubmitting ? 'Subiendo…' : 'Publicar foto'}</button>
         </>}
      >
         <div className="grid md:grid-cols-[minmax(0,1fr)_300px] gap-5">
            <div className="rounded-[var(--radius-media)] overflow-hidden bg-[var(--raised)] flex items-center justify-center min-h-[200px]">
               {preview ? <img src={preview} alt="Foto que vas a subir" className="w-full max-h-[52vh] object-contain" /> : <div className="ft-skeleton w-full h-[260px]" />}
            </div>

            <div className="flex flex-col gap-4 min-w-0">
               <div>
                  <label htmlFor="up-caption" className="field-label">Pie de foto</label>
                  <textarea id="up-caption" className="field" rows={2} maxLength={500} placeholder="Cuenta algo de esta foto" value={caption} onChange={e => setCaption(e.target.value)} />
               </div>
               <div>
                  <label htmlFor="up-comment" className="field-label">Primer comentario <span className="font-normal text-[var(--muted)]">(opcional)</span></label>
                  <input id="up-comment" className="field" maxLength={2000} value={initialComment} onChange={e => setInitialComment(e.target.value)} />
               </div>
               <div className="min-w-0">
                  <span className="field-label">¿Quién sale? {selectedTags.length > 0 && <span className="font-normal text-[var(--muted)] tabular">· {selectedTags.length}</span>}</span>
                  <div className="search">
                     <Search />
                     <label htmlFor="up-tag" className="sr-only">Buscar amigos para etiquetar</label>
                     <input id="up-tag" className="field !min-h-[40px]" placeholder="Buscar amigos" value={tagSearch} onChange={e => setTagSearch(e.target.value)} />
                  </div>
                  {friends.length === 0 ? (
                     <p className="meta mt-2">Cuando tengas amigos podrás etiquetarlos.</p>
                  ) : (
                     <ul className="mt-2 max-h-[180px] overflow-y-auto -mx-1">
                        {filteredFriends.map(f => {
                           const on = selectedTags.includes(f.id);
                           return (
                              <li key={f.id}>
                                 <button type="button" role="checkbox" aria-checked={on} onClick={() => handleToggleTag(f.id)} className={`row !py-2 ${on ? '!bg-[var(--accent-soft)]' : ''}`}>
                                    <Avatar src={f.avatar} name={f.name} lastName={f.lastName} size={32} />
                                    <span className="flex-1 min-w-0 text-[14px] font-medium truncate">{f.name} {f.lastName}</span>
                                    <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${on ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--on-accent)]' : 'border-[var(--control)]'}`}>{on && <Check size={13} strokeWidth={3} />}</span>
                                 </button>
                              </li>
                           );
                        })}
                     </ul>
                  )}
               </div>
            </div>
         </div>
      </Dialog>
   );
};

export default PhotoUploadModal;
