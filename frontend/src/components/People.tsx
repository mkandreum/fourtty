import React, { useState, useEffect } from 'react';
import { LiquidSegmented, LiquidSlider } from './LiquidUI';
import { ACCENT, contentFor, glassFor } from '../liquid';
import { useTheme } from '../contexts/ThemeContext';

const GENDERS = ['', 'Hombre', 'Mujer'];
const AGE_MIN = 14;
const AGE_MAX = 80;
import { Search, Filter, User as UserIcon, MapPin, Briefcase, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { User } from '../types';
import { motion, AnimatePresence } from 'framer-motion';

const People: React.FC = () => {
    const navigate = useNavigate();
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQ, setSearchQ] = useState('');
    const { theme } = useTheme();
    const [filters, setFilters] = useState({
        gender: '',
        location: '',
        ageMin: '',
        ageMax: ''
    });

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
            console.error("Fetch users error:", e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const timeoutId = setTimeout(fetchUsers, 500);
        return () => clearTimeout(timeoutId);
    }, [searchQ, filters]);

    const handleNavigate = (id: number) => {
        navigate(`/profile/${id}`);
    };

    return (
        <div className="flex flex-col md:flex-row gap-4 p-3 md:p-0">
            {/* Left Column: Filters */}
            <aside className="w-full md:w-[240px] shrink-0">
                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-[2rem] shadow-xl overflow-hidden transition-colors duration-200 ring-1 ring-black/5 dark:ring-white/5">
                    <div className="bg-[var(--accent)]/10 border-b border-[var(--border-soft)] p-4 flex items-center gap-2 transition-colors duration-200">
                        <Filter size={16} className="text-[var(--accent)]" />
                        <span className="text-[13px] font-extrabold text-[var(--accent)] uppercase tracking-wider">Filtros</span>
                    </div>
                    <div className="p-4 flex flex-col gap-6">
                        {/* Gender */}
                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Sexo</label>
                            <LiquidSegmented
                                items={['Todos', 'Chicos', 'Chicas']}
                                selected={Math.max(0, GENDERS.indexOf(filters.gender))}
                                onSelect={(i) => setFilters(f => ({ ...f, gender: GENDERS[i] }))}
                                accent={ACCENT[theme]}
                                onAccent="#ffffff"
                                content={contentFor(theme)}
                                height={36}
                                glass={glassFor(theme)}
                            />
                        </div>

                        {/* Location */}
                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Localidad</label>
                            <div className="relative">
                                <MapPin size={10} className="absolute left-1.5 top-2 text-gray-500" />
                                <input
                                    type="text"
                                    className="w-full bg-[var(--input-bg)] text-[var(--input-text)] border border-[var(--border-color)] rounded-lg py-1 pl-5 pr-1 text-[11px] transition-colors"
                                    placeholder="Ej: Madrid"
                                    value={filters.location}
                                    onChange={(e) => setFilters({ ...filters, location: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Age Range */}
                        <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Edad</label>
                            {/* Deslizadores de cristal: desde / hasta */}
                            <div className="flex flex-col gap-1 text-[var(--text-muted)]">
                                <span className="text-[11px]">Desde</span>
                                <LiquidSlider
                                    value={filters.ageMin ? Number(filters.ageMin) : AGE_MIN}
                                    min={AGE_MIN} max={AGE_MAX} step={1}
                                    accent={ACCENT[theme]}
                                    track={theme === 'dark' ? '#262626' : '#e2e8f0'}
                                    format={(v) => (v <= AGE_MIN ? 'Cualquiera' : `${v} años`)}
                                    label="Edad mínima"
                                    onChange={(v) => setFilters(f => ({ ...f, ageMin: v <= AGE_MIN ? '' : String(Math.min(v, Number(f.ageMax || AGE_MAX))) }))}
                                />
                                <span className="text-[11px]">Hasta</span>
                                <LiquidSlider
                                    value={filters.ageMax ? Number(filters.ageMax) : AGE_MAX}
                                    min={AGE_MIN} max={AGE_MAX} step={1}
                                    accent={ACCENT[theme]}
                                    track={theme === 'dark' ? '#262626' : '#e2e8f0'}
                                    format={(v) => (v >= AGE_MAX ? 'Cualquiera' : `${v} años`)}
                                    label="Edad máxima"
                                    onChange={(v) => setFilters(f => ({ ...f, ageMax: v >= AGE_MAX ? '' : String(Math.max(v, Number(f.ageMin || AGE_MIN))) }))}
                                />
                                <span className="text-[11px] text-center">
                                    {filters.ageMin || filters.ageMax
                                        ? `${filters.ageMin || AGE_MIN} – ${filters.ageMax || `${AGE_MAX}+`} años`
                                        : 'Cualquier edad'}
                                </span>
                            </div>
                        </div>

                        <button
                            onClick={() => {
                                setFilters({ gender: '', location: '', ageMin: '', ageMax: '' });
                                setSearchQ('');
                            }}
                            className="bg-[var(--card-bg)] text-[#cc0000] border border-[#ffcccc] py-1 rounded-lg text-[10px] font-bold hover:bg-red-500/10 transition-colors"
                        >
                            Limpiar filtros
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Column: Results */}
            <main className="flex-1 min-w-0">
                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-[2.5rem] shadow-2xl transition-colors duration-200 ring-1 ring-black/5 dark:ring-white/5 overflow-hidden">
                    <div className="p-6 border-b border-[var(--border-soft)] flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors duration-200">
                        <h2 className="text-[var(--accent)] font-extrabold text-[18px] flex items-center gap-2 shrink-0">
                            <UserPlus size={20} /> Gente en {import.meta.env.VITE_APP_NAME || 'Fourtty'}
                        </h2>
                        <div className="relative w-full sm:max-w-[320px]">
                            <input
                                type="text"
                                className="w-full bg-[var(--input-bg)] text-[var(--input-text)] border border-[var(--border-color)] rounded-2xl py-2.5 pl-10 pr-4 text-[13px] placeholder-gray-500 focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
                                placeholder="Buscar por nombre..."
                                value={searchQ}
                                onChange={(e) => setSearchQ(e.target.value)}
                            />
                            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
                        </div>
                    </div>

                    <div className="p-6">
                        {isLoading ? (
                            <div className="p-8 text-center text-[12px] text-gray-400">Buscando personas...</div>
                        ) : users.length === 0 ? (
                            <div className="p-12 text-center">
                                <p className="text-[13px] text-gray-500 mb-2">No hemos encontrado a nadie con esos criterios.</p>
                                <p className="text-[11px] text-[var(--text-secondary)] cursor-pointer hover:underline" onClick={() => { setFilters({ gender: '', location: '', ageMin: '', ageMax: '' }); setSearchQ(''); }}>Mostrar a todo el mundo</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <AnimatePresence mode="popLayout">
                                    {users.map((u, idx) => (
                                        <motion.div
                                            key={u.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: (idx % 20) * 0.03 }}
                                            className="flex gap-3 p-2 border border-transparent hover:border-[var(--border-color)] hover:bg-[var(--bg-color)] rounded-xl cursor-pointer group transition-all"
                                            onClick={() => handleNavigate(u.id)}
                                        >
                                            <div className="w-[60px] h-[60px] shrink-0 bg-[var(--card-bg)] border border-[var(--border-color)] p-[1px] shadow-sm transition-colors duration-200">
                                                <img
                                                    src={u.avatar || `/api/proxy/avatar?name=${encodeURIComponent(u.name)}`}
                                                    alt={u.name}
                                                    className="w-full h-full object-cover rounded-lg"
                                                />
                                            </div>
                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="text-[13px] font-bold text-[var(--text-secondary)] group-hover:underline truncate">{u.name}</div>
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                                    {u.age && (
                                                        <span className="text-[10px] text-[var(--text-main)] font-bold transition-colors duration-200">{u.age} años</span>
                                                    )}
                                                    {u.location && (
                                                        <span className="text-[10px] text-gray-500 flex items-center gap-0.5 truncate">
                                                            <MapPin size={8} /> {u.location}
                                                        </span>
                                                    )}
                                                    {u.occupation && (
                                                        <div className="text-[10px] text-gray-400 flex items-center gap-0.5 mt-0.5 truncate italic">
                                                            <Briefcase size={8} /> {u.occupation}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="self-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button className="bg-[var(--accent)] text-white p-1 rounded-full shadow-sm">
                                                    <UserIcon size={12} fill="white" strokeWidth={0} />
                                                </button>
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default People;
