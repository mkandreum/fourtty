import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

/**
 * Diálogo: centrado en escritorio, anclado abajo en el móvil.
 * Escape y el fondo lo cierran; el foco entra en el diálogo al abrirse.
 */
const Dialog: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
  busy?: boolean;
}> = ({ title, onClose, children, footer, width = 520, busy }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose, busy]);

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-6">
      <motion.div
        className="absolute inset-0 bg-[var(--scrim)]"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={() => !busy && onClose()}
      />
      <motion.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16, transition: { duration: 0.14 } }}
        transition={{ type: 'spring', damping: 30, stiffness: 380 }}
        className="relative w-full bg-[var(--surface)] rounded-t-[22px] sm:rounded-[20px] shadow-[0_24px_70px_rgba(0,0,0,0.25)] flex flex-col max-h-[92dvh] outline-none"
        style={{ maxWidth: width }}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h2 className="text-[18px] font-bold tracking-[-0.02em]">{title}</h2>
          <button onClick={onClose} disabled={busy} className="icon-btn -mr-2" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="px-5 pb-5 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[var(--border)] flex justify-end gap-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}>
            {footer}
          </div>
        )}
      </motion.div>
    </div>,
    document.body
  );
};

export default Dialog;
