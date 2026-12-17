import { io } from 'socket.io-client';
import { getServerBaseUrl } from '../../config/apiConfig';

// Un solo socket a /cocina por token para franja, modal, selector, «mi stock» y alertas (antes uno por instancia).
const porToken = new Map();

export function suscribirCocina(token, handlers) {
  let e = porToken.get(token);
  if (!e) {
    e = {
      socket: io(`${getServerBaseUrl()}/cocina`, { auth: { token }, transports: ['websocket', 'polling'] }),
      usos: 0,
    };
    porToken.set(token, e);
  }
  e.usos += 1;
  const lista = Object.entries(handlers || {});
  lista.forEach(([ev, fn]) => e.socket.on(ev, fn));
  return () => {
    lista.forEach(([ev, fn]) => e.socket.off(ev, fn));
    e.usos -= 1;
    if (e.usos <= 0) {
      e.socket.disconnect();
      if (porToken.get(token) === e) porToken.delete(token);
    }
  };
}

export function socketCocinaConectado(token) {
  const e = porToken.get(token);
  return Boolean(e && e.socket.connected);
}
