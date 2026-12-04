import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../api';

interface InvitationsProps {
    compact?: boolean;
}

const Invitations: React.FC<InvitationsProps> = ({ compact = false }) => {
    const { user, updateUser } = useAuth();
    const { showToast } = useToast();
    const [inviteEmail, setInviteEmail] = useState('');
    const [isInviting, setIsInviting] = useState(false);
    const [myInvitations, setMyInvitations] = useState<any[]>([]);

    const fetchInvitations = async () => {
        try {
            const res = await api.get('/invitations/my');
            setMyInvitations(res.data.invitations);
        } catch (error) {
            console.error("Error fetching invitations:", error);
        }
    };

    useEffect(() => {
        fetchInvitations();
    }, []);

    const handleSendInvite = async () => {
        if (!inviteEmail.trim()) return;
        setIsInviting(true);
        try {
            const res = await api.post('/invitations/generate', { email: inviteEmail });
            showToast(res.data.message || "Invitación enviada", "success");

            const userRes = await api.get('/auth/me');
            updateUser(userRes.data.user);

            setInviteEmail('');
            fetchInvitations();
        } catch (e: any) {
            showToast(e.response?.data?.error || "Error al generar invitación", "error");
        } finally {
            setIsInviting(false);
        }
    };

    const left = user?.invitationsCount || 0;
    const copy = async (code: string) => {
        try {
            await navigator.clipboard.writeText(code);
            showToast(`Código ${code} copiado`, 'success');
        } catch {
            showToast('No se pudo copiar el código', 'error');
        }
    };

    return (
        <div className={compact ? '' : 'card p-4 sm:p-5'}>
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="section-title">Invita a alguien</h2>
                <span className="meta tabular">{left === 1 ? 'Te queda 1' : `Te quedan ${left}`}</span>
            </div>
            <p className="meta mt-1">Fourtty es por invitación: le llega un código a su correo.</p>

            <form
                className="mt-3 flex flex-col gap-2"
                onSubmit={(e) => { e.preventDefault(); handleSendInvite(); }}
            >
                <label htmlFor={compact ? 'invite-email-compact' : 'invite-email'} className="sr-only">Correo de tu amigo</label>
                <input
                    id={compact ? 'invite-email-compact' : 'invite-email'}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="correo@ejemplo.com"
                    className="field"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                />
                <button
                    type="submit"
                    disabled={isInviting || !inviteEmail.trim() || left <= 0}
                    className="btn btn-primary btn-block"
                >
                    {isInviting ? 'Enviando…' : left <= 0 ? 'No te quedan invitaciones' : 'Enviar invitación'}
                </button>
            </form>

            {myInvitations.length > 0 && (
                <div className="mt-4">
                    <p className="text-[13px] font-semibold text-[var(--text)] mb-1">Tus códigos</p>
                    <ul className="flex flex-col">
                        {myInvitations.slice(0, compact ? 4 : 8).map(inv => (
                            <li key={inv.id} className="flex items-center justify-between gap-3 py-2">
                                <span className={`tabular font-semibold tracking-[0.08em] text-[14px] ${inv.used ? 'text-[var(--faint)] line-through' : 'text-[var(--text)]'}`}>
                                    {inv.code}
                                </span>
                                {inv.used ? (
                                    <span className="meta">{inv.usedBy?.name ? `Usado por ${inv.usedBy.name}` : 'Usado'}</span>
                                ) : (
                                    <button type="button" onClick={() => copy(inv.code)} className="btn btn-ghost btn-sm">Copiar</button>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default Invitations;
