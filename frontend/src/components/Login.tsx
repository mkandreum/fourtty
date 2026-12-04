import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../api';
import { LoginResponse } from '../types';

/** Entrar o crear una cuenta (con código de invitación). */
const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [lastName, setLastName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      if (isRegister) {
        const response = await api.post('/auth/register', { name, lastName, email, password, inviteCode });
        login(response.data.token, response.data.user);
      } else {
        const response = await api.post<LoginResponse>('/auth/login', { email, password });
        login(response.data.token, response.data.user);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error;
      setError(
        msg === 'Invalid credentials' ? 'El correo o la contraseña no son correctos.'
          : msg || (isRegister ? 'No se pudo crear la cuenta. Inténtalo de nuevo.' : 'No se pudo entrar. Inténtalo de nuevo.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (register: boolean) => { setIsRegister(register); setError(''); };

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-[1.05fr_1fr] bg-[var(--ground)]">
      {/* La idea de Fourtty, en un campo de color de marca */}
      <section className="hidden lg:flex flex-col justify-between bg-[#5e1835] text-white p-14 xl:p-20" aria-label="Qué es Fourtty">
        <p className="wordmark !text-white text-[34px]">fourtty</p>
        <div>
          <h2 className="text-[64px] xl:text-[76px] font-bold leading-[0.98] tracking-[-0.045em] max-w-[560px]">Tu gente. Sin desconocidos.</h2>
          <p className="text-[20px] leading-relaxed text-white/80 mt-6 max-w-[460px]">
            La red social privada para ti y tus amigos. Solo se entra con el código de alguien que ya está dentro.
          </p>
        </div>
        <ul className="grid grid-cols-3 gap-6 text-[15px] text-white/75 max-w-[620px]">
          <li><b className="block text-white text-[17px] font-semibold mb-1">Por invitación</b>Cada persona entra con el código de un amigo.</li>
          <li><b className="block text-white text-[17px] font-semibold mb-1">Tus fotos</b>Galerías, etiquetas y comentarios entre amigos.</li>
          <li><b className="block text-white text-[17px] font-semibold mb-1">Sin anuncios</b>Tu muro solo tiene lo que comparten los tuyos.</li>
        </ul>
      </section>

      {/* Formulario */}
      <main className="flex flex-col justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[400px] mx-auto">
          <div className="lg:hidden mb-8">
            <p className="wordmark text-[40px]">fourtty</p>
            <p className="text-[22px] font-semibold tracking-[-0.02em] leading-tight mt-4">Tu gente. Sin desconocidos.</p>
            <p className="meta !text-[15px] mt-2">La red social privada para ti y tus amigos. Se entra por invitación.</p>
          </div>

          <h1 className="text-[26px] font-bold tracking-[-0.03em] leading-tight mb-5">{isRegister ? 'Crea tu cuenta' : 'Entra en Fourtty'}</h1>

          <div className="tabs mb-6" role="tablist" aria-label="Entrar o crear cuenta">
            <button role="tab" className="tab" aria-selected={!isRegister} onClick={() => switchMode(false)}>Entrar</button>
            <button role="tab" className="tab" aria-selected={isRegister} onClick={() => switchMode(true)}>Crear cuenta</button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {isRegister && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="r-name" className="field-label">Nombre</label>
                  <input id="r-name" className="field" autoComplete="given-name" required value={name} onChange={e => setName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="r-last" className="field-label">Apellidos</label>
                  <input id="r-last" className="field" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="l-email" className="field-label">Correo</label>
              <input id="l-email" type="email" inputMode="email" autoComplete="email" className="field" required value={email} onChange={e => setEmail(e.target.value)} />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="l-pass" className="field-label">Contraseña</label>
                {!isRegister && <Link to="/forgot-password" className="text-[13px] font-semibold text-[var(--accent)] hover:underline">¿La has olvidado?</Link>}
              </div>
              <div className="relative">
                <input
                  id="l-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  className="field pr-12"
                  required
                  minLength={isRegister ? 6 : undefined}
                  aria-describedby={isRegister ? 'pass-help' : undefined}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button type="button" onClick={() => setShowPassword(s => !s)} className="icon-btn absolute right-1 top-1/2 -translate-y-1/2 !w-10 !h-10" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {isRegister && <p id="pass-help" className="field-help">Al menos 6 caracteres.</p>}
            </div>

            {isRegister && (
              <div>
                <label htmlFor="r-code" className="field-label">Código de invitación</label>
                <input
                  id="r-code"
                  className="field uppercase tracking-[0.12em] font-semibold tabular"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                  aria-describedby="code-help"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value)}
                />
                <p id="code-help" className="field-help">Te lo envía por correo un amigo que ya está en Fourtty.</p>
              </div>
            )}

            {error && <p className="text-[14px] text-[var(--negative)]" role="alert">{error}</p>}

            <button type="submit" disabled={isLoading} className="btn btn-primary btn-block !min-h-[48px] !text-[15px] mt-1">
              {isLoading ? (isRegister ? 'Creando la cuenta…' : 'Entrando…') : isRegister ? 'Crear cuenta' : 'Entrar'}
            </button>
          </form>

          <p className="meta text-center mt-6">
            {isRegister ? '¿Ya tienes cuenta? ' : '¿Te han invitado? '}
            <button onClick={() => switchMode(!isRegister)} className="font-semibold text-[var(--accent)] hover:underline">
              {isRegister ? 'Entra' : 'Crea tu cuenta'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Login;
