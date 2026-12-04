import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronRight, Users } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import api from '../api';
import { User } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { LiquidSegmented, LiquidSlider } from './LiquidUI';
import { ACCENT, contentFor, glassFor } from '../liquid';
import Dialog from './Dialog';
import { Avatar, EmptyState, PageHeader } from './ui';

const GENDERS = ['', 'Hombre', 'Mujer'];
const GENDER_LABELS = ['Todos', 'Chicos', 'Chicas'];
const AGE_MIN = 14;
const AGE_MAX = 80;
type Filters = { gender: string; location: string; ageMin: string; ageMax: string };
const EMPTY: Filters = { gender: '', location: '', ageMin: '', ageMax: '' };

/** Buscar gente en Fourtty: buscador, filtros en un diálogo y la lista de resultados. */
const People: React.FC = () => {
    const navigate = useNavigate();
    const { theme } = useTheme();
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQ, setSearchQ] = useState('');
    const [filters, setFilters] = useState<Filters>(EMPTY);
    const [draft, setDraft] = useState<Filters>(EMPTY);
    const [showFilters, setShowFilters] = useState(false);

    const fetchUsers = async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams();
            if (searchQ) params.append('q', searchQ);
            if (filters.gender) params.append('gender', filters.gender);
            if (filters.location) params.append('location', filters.location);
            if (filters.ageMin) params.append('ageMin', filters.ageMin);
            if (filters.ageMax) params.append('ageMax', filters.ageMax);
            const res = await api.get(`/users/search?${params.toString()}`);
            setUsers(res.data.users);
        } catch (e) {
            console.error('Fetch users error:', e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const t = setTimeout(fetchUsers, 350);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQ, filters]);

    // Filtros activos, como píldoras que se pueden quitar
    const active: { key: keyof Filters | 'age'; label: string }[] = [];
    if (filters.gender) active.push({ key: 'gender', label: GENDER_LABELS[GENDERS.indexOf(filters.gender)] });
    if (filters.location) active.push({ key: 'location', label: filters.location });
    if (filters.ageMin || filters.ageMax) active.push({ key: 'age', label: `${filters.ageMin || AGE_MIN}–${filters.ageMax || `${AGE_MAX}+`} años` });
    const removeFilter = (k: keyof Filters | 'age') =>
        setFilters(f => (k === 'age' ? { ...f, ageMin: '', ageMax: '' } : { ...f, [k]: '' }));

    const track = theme === 'dark' ? '#262628' : '#ece3e7';

    return (
        <div className="pb-6">
            <PageHeader title="Gente" subtitle="Encuentra a tus amigos en Fourtty" />

            <div className="flex gap-2">
                <div className="search flex-1">
                    <Search />
                    <label htmlFor="people-search" className="sr-only">Buscar por nombre</label>
                    <input
                        id="people-search"
                        type="search"
                        className="field"
                        placeholder="Buscar por nombre"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                    />
                </div>
                <button className="btn btn-secondary !min-h-[44px]" onClick={() => { setDraft(filters); setShowFilters(true); }}>
                    <SlidersHorizontal size={18} />
                    <span className="hidden sm:inline">Filtros</span>
                    {active.length > 0 && <span className="count">{active.length}</span>}
                </button>
            </div>

            {active.length > 0 && (
                <ul className="flex flex-wrap gap-2 mt-3" aria-label="Filtros activos">
                    {active.map(a => (
                        <li key={a.key}>
                            <button onClick={() => removeFilter(a.key)} className="pill pill-accent hover:bg-[var(--accent-track)]" aria-label={`Quitar filtro ${a.label}`}>
                                {a.label} <X size={13} />
                            </button>
                        </li>
                    ))}
                    <li><button onClick={() => setFilters(EMPTY)} className="pill hover:text-[var(--text)]">Quitar todos</button></li>
                </ul>
            )}

            <div className="flex items-baseline justify-between mt-6 mb-2 px-1">
                <h2 className="section-title">{searchQ || active.length ? 'Resultados' : 'En Fourtty'}</h2>
                {!isLoading && <span className="meta tabular">{users.length === 1 ? '1 persona' : `${users.length} personas`}</span>}
            </div>

            {isLoading ? (
                <div className="card p-2" aria-busy="true" aria-label="Buscando">
                    {[0, 1, 2, 3].map(i => (
                        <div key={i} className="flex items-center gap-3 p-3"><div className="ft-skeleton w-12 h-12 !rounded-full" /><div className="flex-1"><div className="ft-skeleton h-3.5 w-1/3" /><div className="ft-skeleton h-3 w-1/2 mt-2" /></div></div>
                    ))}
                </div>
            ) : users.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={<Users size={28} />}
                        title="No hay nadie con esos datos"
                        text="Prueba con otro nombre o quita algún filtro."
                        action={(searchQ || active.length > 0) ? <button className="btn btn-secondary" onClick={() => { setSearchQ(''); setFilters(EMPTY); }}>Ver a todo el mundo</button> : undefined}
                    />
                </div>
            ) : (
                <ul className="card p-2 grid sm:grid-cols-2 sm:gap-x-2">
                    {users.map(u => {
                        const meta = [u.age && `${u.age} años`, u.location, u.occupation].filter(Boolean).join(' · ');
                        return (
                            <li key={u.id}>
                                <button className="row" onClick={() => navigate(`/profile/${u.id}`)}>
                                    <Avatar src={u.avatar} name={u.name} lastName={u.lastName} size={48} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-[15px] font-semibold truncate">{u.name} {u.lastName}</span>
                                        {meta && <span className="block meta truncate">{meta}</span>}
                                    </span>
                                    <ChevronRight size={18} className="text-[var(--faint)] shrink-0" />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <AnimatePresence>
                {showFilters && (
                    <Dialog
                        title="Filtros"
                        onClose={() => setShowFilters(false)}
                        width={460}
                        footer={<>
                            <button className="btn btn-ghost" onClick={() => setDraft(EMPTY)}>Limpiar</button>
                            <button className="btn btn-primary" onClick={() => { setFilters(draft); setShowFilters(false); }}>Ver resultados</button>
                        </>}
                    >
                        <span className="field-label">Mostrar</span>
                        <LiquidSegmented
                            items={GENDER_LABELS}
                            selected={Math.max(0, GENDERS.indexOf(draft.gender))}
                            onSelect={(i) => setDraft(d => ({ ...d, gender: GENDERS[i] }))}
                            accent={ACCENT[theme]} onAccent="#ffffff" content={contentFor(theme)} height={38} glass={glassFor(theme)}
                        />
                        <div className="mt-5">
                            <label htmlFor="f-loc" className="field-label">Vive en</label>
                            <input id="f-loc" className="field" placeholder="Ciudad" value={draft.location} onChange={(e) => setDraft(d => ({ ...d, location: e.target.value }))} />
                        </div>
                        <div className="mt-5">
                            <span className="field-label">
                                Edad: <span className="tabular font-normal text-[var(--muted)]">{draft.ageMin || draft.ageMax ? `${draft.ageMin || AGE_MIN} – ${draft.ageMax || `${AGE_MAX}+`} años` : 'cualquiera'}</span>
                            </span>
                            <p className="meta mt-2">Desde</p>
                            <LiquidSlider
                                value={draft.ageMin ? Number(draft.ageMin) : AGE_MIN} min={AGE_MIN} max={AGE_MAX} step={1}
                                accent={ACCENT[theme]} track={track} label="Edad mínima"
                                format={(v) => (v <= AGE_MIN ? 'Cualquiera' : `${v} años`)}
                                onChange={(v) => setDraft(d => ({ ...d, ageMin: v <= AGE_MIN ? '' : String(Math.min(v, Number(d.ageMax || AGE_MAX))) }))}
                            />
                            <p className="meta mt-3">Hasta</p>
                            <LiquidSlider
                                value={draft.ageMax ? Number(draft.ageMax) : AGE_MAX} min={AGE_MIN} max={AGE_MAX} step={1}
                                accent={ACCENT[theme]} track={track} label="Edad máxima"
                                format={(v) => (v >= AGE_MAX ? 'Cualquiera' : `${v} años`)}
                                onChange={(v) => setDraft(d => ({ ...d, ageMax: v >= AGE_MAX ? '' : String(Math.max(v, Number(d.ageMin || AGE_MIN))) }))}
                            />
                        </div>
                    </Dialog>
                )}
            </AnimatePresence>
        </div>
    );
};

export default People;
