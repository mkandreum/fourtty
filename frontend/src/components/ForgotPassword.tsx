import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

const ForgotPassword: React.FC = () => {
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSent, setIsSent] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setMessage('');
        setIsLoading(true);

        try {
            const response = await api.post('/auth/forgot-password', { email });
            setMessage(response.data.message);
            setIsSent(true);
        } catch (err: any) {
            if (err.response && err.response.data && err.response.data.error) {
                setError(err.response.data.error);
            } else {
                setError('Error al procesar la solicitud. Inténtalo de nuevo.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-[100dvh] flex flex-col justify-center px-6 py-10 bg-[var(--ground)]">
            <div className="w-full max-w-[400px] mx-auto">
                <Link to="/login" className="wordmark text-[36px] inline-block mb-8" aria-label="Fourtty, entrar">fourtty</Link>
                {isSent ? (
                    <div role="status">
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-tight">Mira tu correo</h1>
                        <p className="text-[16px] text-[var(--muted)] mt-3">{message || 'Si el correo está registrado, te hemos enviado un enlace para elegir una contraseña nueva.'}</p>
                        <p className="meta mt-2">El enlace caduca en una hora. Si no lo ves, revisa la carpeta de spam.</p>
                        <Link to="/login" className="btn btn-secondary btn-block mt-8">Volver a entrar</Link>
                    </div>
                ) : (
                    <>
                        <h1 className="text-[28px] font-bold tracking-[-0.03em] leading-tight">¿Olvidaste la contraseña?</h1>
                        <p className="text-[16px] text-[var(--muted)] mt-2">Escribe tu correo y te enviaremos un enlace para elegir una nueva.</p>
                        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-8">
                            <div>
                                <label htmlFor="fp-email" className="field-label">Correo</label>
                                <input id="fp-email" type="email" inputMode="email" autoComplete="email" required className="field" value={email} onChange={e => setEmail(e.target.value)} />
                            </div>
                            {error && <p className="text-[14px] text-[var(--negative)]" role="alert">{error}</p>}
                            <button type="submit" disabled={isLoading || !email.trim()} className="btn btn-primary btn-block !min-h-[48px]">{isLoading ? 'Enviando…' : 'Enviar enlace'}</button>
                        </form>
                        <p className="meta text-center mt-6"><Link to="/login" className="font-semibold text-[var(--accent)] hover:underline">Volver a entrar</Link></p>
                    </>
                )}
            </div>
        </div>
    );
};

export default ForgotPassword;
