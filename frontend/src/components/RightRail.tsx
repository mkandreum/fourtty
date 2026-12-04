import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { useToast } from '../contexts/ToastContext';
import { User } from '../types';
import Invitations from './Invitations';
import { openChatWith } from './ChatBar';
import { Avatar } from './ui';

/**
 * Columna derecha de escritorio: lo que pide una acción (solicitudes), lo propio de
 * Fourtty (el cupo de invitaciones), quién está conectado y quién ha visitado tu perfil.
 */
const RightRail: React.FC = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [friends, setFriends] = useState<User[]>([]);
  const [online, setOnline] = useState<number[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [visits, setVisits] = useState(0);

  const load = async () => {
    if (!user) return;
    try {
      const [f, r, v, s] = await Promise.all([
        api.get(`/users/${user.id}/friends`),
        api.get('/friendships/requests'),
        api.get('/visitors'),
        api.get('/stats'),
      ]);
      setFriends(f.data.friends);
      setRequests(r.data.requests);
      setVisitors(v.data.visitors);
      setVisits(s.data.visits);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user?.id]);

  useEffect(() => {
    if (!socket) return;
    const onOnline = (ids: number[]) => setOnline(ids);
    socket.on('online_users', onOnline);
    socket.emit('get_online_users');
    return () => { socket.off('online_users', onOnline); };
  }, [socket]);

  const answer = async (id: number, accept: boolean) => {
    try {
      await api.put(`/friendships/${id}/${accept ? 'accept' : 'reject'}`);
      showToast(accept ? 'Solicitud aceptada' : 'Solicitud rechazada', accept ? 'success' : 'info');
      load();
    } catch {
      showToast('No se pudo responder a la solicitud', 'error');
    }
  };

  const sorted = [...friends].sort((a, b) => Number(online.includes(b.id)) - Number(online.includes(a.id)));
  const onlineCount = friends.filter(f => online.includes(f.id)).length;

  return (
    <div className="flex flex-col gap-4">
      {requests.length > 0 && (
        <section className="card p-4" aria-labelledby="rail-requests">
          <div className="flex items-baseline justify-between">
            <h2 id="rail-requests" className="section-title">Solicitudes</h2>
            <span className="count">{requests.length}</span>
          </div>
          <ul className="mt-2 flex flex-col">
            {requests.slice(0, 4).map(req => (
              <li key={req.id} className="py-2">
                <div className="flex items-center gap-3">
                  <Avatar src={req.user.avatar} name={req.user.name} lastName={req.user.lastName} size={40} onClick={() => navigate(`/profile/${req.user.id}`)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold truncate">{req.user.name} {req.user.lastName}</p>
                    {req.user.location && <p className="meta truncate">{req.user.location}</p>}
                  </div>
                </div>
                <div className="flex gap-2 mt-2 pl-[52px]">
                  <button className="btn btn-primary btn-sm flex-1" onClick={() => answer(req.id, true)}>Aceptar</button>
                  <button className="btn btn-secondary btn-sm flex-1" onClick={() => answer(req.id, false)}>Ahora no</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4" aria-label="Invitaciones">
        <Invitations compact />
      </section>

      <section className="card p-2" aria-labelledby="rail-friends">
        <div className="flex items-baseline justify-between px-2 pt-2 pb-1">
          <h2 id="rail-friends" className="section-title">Amigos</h2>
          <span className="meta tabular">{onlineCount} conectados</span>
        </div>
        {sorted.length === 0 ? (
          <p className="meta px-2 pb-3">Aún no tienes amigos. Invita a alguien o búscalo en Gente.</p>
        ) : (
          <ul>
            {sorted.slice(0, 8).map(f => (
              <li key={f.id}>
                <button className="row" onClick={() => openChatWith(f)} aria-label={`Escribir a ${f.name}`}>
                  <Avatar src={f.avatar} name={f.name} lastName={f.lastName} size={36} online={online.includes(f.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium truncate">{f.name} {f.lastName}</span>
                    <span className="block meta truncate">{online.includes(f.id) ? 'Conectado' : f.status || 'Desconectado'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4" aria-labelledby="rail-visits">
        <div className="flex items-baseline justify-between">
          <h2 id="rail-visits" className="section-title">Visitas a tu perfil</h2>
          <span className="text-[20px] font-semibold tabular">{visits}</span>
        </div>
        {visitors.length > 0 ? (
          <div className="flex -space-x-2 mt-3">
            {visitors.slice(0, 7).map(v => (
              <Avatar key={v.id} src={v.avatar} name={v.name} lastName={v.lastName} size={32} className="ring-2 ring-[var(--surface)]" onClick={() => navigate(`/profile/${v.id}`)} />
            ))}
          </div>
        ) : (
          <p className="meta mt-1">Nadie ha pasado todavía.</p>
        )}
      </section>
    </div>
  );
};

export default RightRail;
