import React from 'react';
import { useToast } from '../contexts/ToastContext';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

/** Avisos de respaldo, por si la isla de cristal (LiquidUI) no se ha cargado. */
const ToastContainer: React.FC = () => {
    const { toasts, removeToast } = useToast();
    return (
        <div className="fixed top-3 inset-x-0 z-[400] flex flex-col items-center gap-2 px-4 pointer-events-none" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }} aria-live="polite">
            <AnimatePresence>
                {toasts.map((toast) => (
                    <motion.div
                        key={toast.id}
                        initial={{ opacity: 0, y: -16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
                        className="pointer-events-auto flex items-center gap-3 max-w-[420px] w-full rounded-[14px] bg-[var(--text)] text-[var(--ground)] px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.25)]"
                        role={toast.type === 'error' ? 'alert' : 'status'}
                    >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${toast.type === 'error' ? 'bg-[var(--negative)]' : toast.type === 'success' ? 'bg-[var(--online)]' : 'bg-[var(--accent)]'}`} />
                        <span className="text-[14px] flex-1">{toast.message}</span>
                        <button onClick={() => removeToast(toast.id)} className="opacity-70 hover:opacity-100" aria-label="Cerrar aviso"><X size={16} /></button>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
};

export default ToastContainer;
