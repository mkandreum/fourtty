/**
 * Cristal líquido (LiquidUI) con la paleta de Fourtty: fondo negro o claro y
 * acento rosa. Solo cambia el tinte; blur, saturación y refracción son los de la librería.
 */
import type { GlassStyle } from './components/LiquidUI';
import { icons as baseIcons } from './components/LiquidUI';

export type Theme = 'light' | 'dark';

export const ACCENT: Record<Theme, string> = { dark: '#f472b6', light: '#f02d8d' };
export const RED = '#FF6B60';

export const glassFor = (theme: Theme): GlassStyle =>
  theme === 'dark'
    ? { surface: 'rgba(14,14,16,0.52)', fallback: 'rgba(16,16,18,0.94)', rim: 'rgba(255,255,255,0.16)' }
    : { surface: 'rgba(255,255,255,0.58)', fallback: 'rgba(250,250,252,0.95)', rim: 'rgba(255,255,255,0.55)' };

/** Colores de contenido (iconos y etiquetas sin seleccionar). */
export const contentFor = (theme: Theme) => (theme === 'dark' ? 'rgba(241,245,249,0.78)' : 'rgba(30,41,59,0.72)');

const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const icons = {
  ...baseIcons,
  home: svg('<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'),
  photos: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  status: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  invite: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5 1.6 0 3 .4 4.2 1.2M19 8v6M16 11h6"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  comment: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  tag: svg('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'),
};

/** La isla va bajo la barra superior; su texto es blanco, así que siempre lleva cristal oscuro. */
export const initLiquid = () => {
  const ui = (window as any).LiquidUI;
  if (!ui) return;
  ui.island({ top: 72, glass: { surface: 'rgba(18,10,16,0.66)', fallback: 'rgba(20,12,18,0.95)', rim: 'rgba(255,255,255,0.18)' } });
};
