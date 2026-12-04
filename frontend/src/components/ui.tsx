import React from 'react';

/** URL completa de una imagen subida (o la misma si ya es absoluta). */
export const assetUrl = (path?: string | null): string | undefined => {
  if (!path) return undefined;
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
  const base = import.meta.env.VITE_API_URL?.replace(/\/api$/, '') || '';
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
};

const initials = (name?: string, lastName?: string) =>
  `${(name || '?').trim()[0] || ''}${(lastName || '').trim()[0] || ''}`.toUpperCase();

/**
 * Avatar: la foto de la persona o sus iniciales sobre el tinte de marca.
 * Los avatares generados por el servidor (/api/proxy/avatar) se tratan como "sin foto".
 */
export const Avatar: React.FC<{
  src?: string | null;
  name?: string;
  lastName?: string;
  size?: number;
  online?: boolean;
  className?: string;
  onClick?: () => void;
}> = ({ src, name, lastName, size = 40, online, className = '', onClick }) => {
  const [failed, setFailed] = React.useState(false);
  const real = src && !src.includes('/proxy/avatar') && !src.includes('ui-avatars.com') && !failed;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
      aria-label={onClick ? `Perfil de ${name || ''}` : undefined}
    >
      {real ? (
        <img src={assetUrl(src)} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true">{initials(name, lastName)}</span>
      )}
      {online && <span className="avatar-dot" aria-label="Conectado" />}
    </Tag>
  );
};

const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

/** "hace 5 min", "ayer", "3 dic" */
export const timeAgo = (date: string | Date): string => {
  const d = new Date(date);
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return 'ahora';
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day');
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short' });
};

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }> = ({ icon, title, text, action }) => (
  <div className="flex flex-col items-center text-center px-6 py-12 gap-2">
    {icon && <div className="text-[var(--faint)] mb-1">{icon}</div>}
    <p className="text-[15px] font-semibold text-[var(--text)]">{title}</p>
    {text && <p className="meta max-w-[320px]">{text}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

/** Cabecera de pantalla: título y, a la derecha, como mucho una acción. */
export const PageHeader: React.FC<{ title: string; subtitle?: React.ReactNode; action?: React.ReactNode }> = ({ title, subtitle, action }) => (
  <div className="flex items-center lg:items-end justify-between gap-4 mb-4 lg:mb-6">
    <div className="min-w-0">
      <h1 className="sr-only lg:not-sr-only text-[30px] font-bold tracking-[-0.03em] leading-tight text-[var(--text)]">{title}</h1>
      {subtitle && <p className="meta lg:mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);
