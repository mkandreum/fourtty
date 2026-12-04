import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../api';

const ResetPassword: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password.length < 6) {
            setError('La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Las contraseñas no coinciden.');
            return;
        }

        setIsLoading(true);

        try {
            await api.post('/auth/reset-password', { token, password });
            setIsSuccess(true);
            // Auto redirect after 3 seconds
            setTimeout(() => {
                navigate('/login');
            }, 3000);
        } catch (err: any) {
            if (err.response && err.response.data && err.response.data.error) {
                setError(err.response.data.error);
            } else {
                setError('El enlace de recuperación es inválido o ha expirado.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-[100dvh] flex flex-col justify-center px-6 py-10 bg-[var(--ground)]">
            <div className="w-full max-w-[400px] mx-auto">
                <Link to="/login" className="wordmark text-[36px] inline-block mb-8" aria-label="Fourtty, entrar">fourtty</Link>
                {isSuccess ? (
                    <div role="status">
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-tight">Contraseña cambiada</h1>
                        <p className="text-[16px] text-[var(--muted)] mt-3">Ya puedes entrar con tu contraseña nueva. Te llevamos en unos segundos.</p>
                        <Link to="/login" className="btn btn-primary btn-block mt-8">Entrar ahora</Link>
                    </div>
                ) : (
                    <>
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-tight">Elige una contraseña nueva</h1>
                        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-8">
                            <div>
                                <label htmlFor="rp-pass" className="field-label">Contraseña nueva</label>
                                <input id="rp-pass" type="password" autoComplete="new-password" required minLength={6} aria-describedby="rp-help" className="field" value={password} onChange={e => setPassword(e.target.value)} />
                                <p id="rp-help" className="field-help">Al menos 6 caracteres.</p>
                            </div>
                            <div>
                                <label htmlFor="rp-pass2" className="field-label">Repítela</label>
                                <input id="rp-pass2" type="password" autoComplete="new-password" required className="field" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                            </div>
                            {error && <p className="text-[14px] text-[var(--negative)]" role="alert">{error}</p>}
                            <button type="submit" disabled={isLoading} className="btn btn-primary btn-block !min-h-[48px]">{isLoading ? 'Guardando…' : 'Guardar contraseña'}</button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
};

export default ResetPassword;
