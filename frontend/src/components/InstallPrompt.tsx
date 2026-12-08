import React, { useEffect, useState } from 'react';
import { X, Share, SquarePlus } from 'lucide-react';

/**
 * Aviso para instalar Fourtty como app en el móvil.
 * Android (Chrome, Edge, Samsung): botón que abre el diálogo de instalación del sistema.
 * iPhone/iPad: no hay diálogo, así que explica los dos toques de «Compartir → Añadir a pantalla de inicio».
 * No sale en el ordenador, dentro de la app ya instalada ni durante dos semanas después de cerrarlo.
 */

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// El evento puede llegar antes de que React monte el aviso: se guarda desde que carga el módulo.
let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferred = e as BIPEvent;
        listeners.forEach((l) => l());
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        localStorage.setItem('ft-install-dismissed', String(Date.now() + 1000 * 60 * 60 * 24 * 3650));
        listeners.forEach((l) => l());
    });
}

const KEY = 'ft-install-dismissed';
const SNOOZE = 1000 * 60 * 60 * 24 * 14;

const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIOS = () =>
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isTouchPhone = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;
const snoozed = () => Number(localStorage.getItem(KEY) || 0) > Date.now();

const InstallPrompt: React.FC = () => {
    const [, force] = useState(0);
    const [visible, setVisible] = useState(false);
    const [steps, setSteps] = useState(false);
    const ios = typeof window !== 'undefined' && isIOS();

    useEffect(() => {
        const update = () => force((x) => x + 1);
        listeners.add(update);
        // Un rato después de entrar, para no tapar lo primero que se ve
        const t = setTimeout(() => setVisible(true), 4000);
        return () => { listeners.delete(update); clearTimeout(t); };
    }, []);

    if (!visible || isStandalone() || !isTouchPhone() || snoozed()) return null;
    if (!ios && !deferred) return null; // Android sin diálogo disponible (navegador no compatible o ya instalada)

    const close = () => { localStorage.setItem(KEY, String(Date.now() + SNOOZE)); setVisible(false); };
    const install = async () => {
        if (!deferred) return;
        const ev = deferred;
        deferred = null;
        await ev.prompt();
        const { outcome } = await ev.userChoice;
        if (outcome === 'dismissed') close(); else setVisible(false);
    };

    return (
        <div
            className="fixed inset-x-3 z-[60] lg:hidden"
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + clamp(88px, 24vw, 112px))' }}
            role="dialog"
            aria-label="Instalar Fourtty"
        >
            <div className="card shadow-[0_12px_32px_rgba(0,0,0,0.18)] p-3.5 max-w-[480px] mx-auto">
                <div className="flex items-center gap-3">
                    <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-[11px] shrink-0" />
                    <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold leading-tight">Ten Fourtty en tu pantalla de inicio</p>
                        <p className="meta mt-0.5">Se abre como una app, a pantalla completa.</p>
                    </div>
                    <button onClick={close} className="icon-btn -mr-1 -mt-5 shrink-0" aria-label="Ahora no"><X size={18} /></button>
                </div>

                {ios ? (
                    steps ? (
                        <ol className="mt-3 flex flex-col gap-2 text-[14px]">
                            <li className="flex items-center gap-2.5">
                                <span className="count shrink-0">1</span>
                                <span>Toca <b className="font-semibold">Compartir</b> <Share size={16} className="inline -mt-1 text-[var(--accent)]" aria-label="(el cuadrado con la flecha)" /> en la barra de Safari</span>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <span className="count shrink-0">2</span>
                                <span>Elige <b className="font-semibold">Añadir a pantalla de inicio</b> <SquarePlus size={16} className="inline -mt-1 text-[var(--accent)]" aria-hidden="true" /></span>
                            </li>
                        </ol>
                    ) : (
                        <button onClick={() => setSteps(true)} className="btn btn-primary btn-block mt-3">Cómo instalarla</button>
                    )
                ) : (
                    <button onClick={install} className="btn btn-primary btn-block mt-3">Instalar</button>
                )}
            </div>
        </div>
    );
};

export default InstallPrompt;
