import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_ORIGIN, getToken } from '../api/client';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineMap, setOnlineMap] = useState({});

  useEffect(() => {
    if (!user) {
      setSocket(null);
      return;
    }

    const s = io(API_ORIGIN || '/', {
      auth: { token: getToken() },
      transports: ['websocket', 'polling'],
    });

    s.on('user:presence', ({ userId, isOnline }) => {
      setOnlineMap((prev) => ({ ...prev, [userId]: isOnline }));
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [user?.id]);

  return (
    <SocketContext.Provider value={{ socket, onlineMap }}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
