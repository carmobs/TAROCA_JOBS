import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import api, { buildMediaUrl, getWsBaseUrl, normalizeList } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  FiArrowLeft,
  FiSend,
  FiLoader,
  FiMessageSquare,
  FiUser,
  FiWifi,
  FiWifiOff,
} from 'react-icons/fi';

function formatTime(isoDate) {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export default function ChatPage() {
  const { conversacionId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, token } = useAuth();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  // Listar conversaciones del usuario (paginadas por DRF)
  const {
    data: conversations = [],
    isLoading: loadingConversations,
  } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const response = await api.get('/chat/conversaciones/');
      return normalizeList(response.data);
    },
    refetchInterval: 15000,
  });

  // Cargar historial de mensajes de la conversación activa
  const {
    data: messagesData = [],
    isLoading: loadingMessages,
  } = useQuery({
    queryKey: ['messages', conversacionId],
    queryFn: async () => {
      if (!conversacionId) return [];
      const response = await api.get(`/chat/conversaciones/${conversacionId}/mensajes/`);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unread-messages'] });
      return normalizeList(response.data);
    },
    enabled: Boolean(conversacionId),
  });

  useEffect(() => {
    setMessages(messagesData);
  }, [messagesData, conversacionId]);

  // Conexión WebSocket autenticada con JWT + fallback silencioso a REST
  useEffect(() => {
    if (!conversacionId || !token) {
      setWsConnected(false);
      return undefined;
    }

    let isActive = true;
    let reconnectTimer = null;

    const connectSocket = () => {
      if (!isActive) return;
      try {
        const wsUrl = `${getWsBaseUrl()}/chat/${conversacionId}/?token=${encodeURIComponent(token)}`;
        const socket = new WebSocket(wsUrl);
        socketRef.current = socket;

        socket.onopen = () => {
          if (isActive) setWsConnected(true);
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'chat_message' && data.message) {
              setMessages((prev) => {
                if (prev.some((item) => item.id === data.message.id)) {
                  return prev;
                }
                return [...prev, data.message];
              });
              queryClient.invalidateQueries({ queryKey: ['conversations'] });
            }
          } catch (parseErr) {
            console.error('Error procesando mensaje WebSocket:', parseErr);
          }
        };

        socket.onclose = () => {
          if (isActive) {
            setWsConnected(false);
            reconnectTimer = setTimeout(connectSocket, 4000);
          }
        };

        socket.onerror = () => {
          if (isActive) setWsConnected(false);
        };
      } catch (err) {
        if (isActive) setWsConnected(false);
      }
    };

    connectSocket();

    return () => {
      isActive = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socketRef.current) {
        socketRef.current.onclose = null;
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [conversacionId, token, queryClient]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => String(c.id) === String(conversacionId)),
    [conversations, conversacionId]
  );

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || !conversacionId || isSending) return;

    setIsSending(true);
    try {
      const response = await api.post(
        `/chat/conversaciones/${conversacionId}/enviar_mensaje/`,
        { contenido: content }
      );
      const createdMessage = response.data;
      setMessages((prev) => {
        if (prev.some((item) => item.id === createdMessage.id)) return prev;
        return [...prev, createdMessage];
      });
      setNewMessage('');
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo enviar el mensaje');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-[calc(100vh-4rem)] py-6">
      <div className="max-w-6xl mx-auto px-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex h-[calc(100vh-9rem)] min-h-[520px]">
          {/* SIDEBAR DE CONVERSACIONES */}
          <div
            className={`${
              conversacionId ? 'hidden md:flex' : 'flex'
            } w-full md:w-80 bg-white border-r border-gray-200 flex-col`}
          >
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <h1 className="text-lg font-bold text-gray-900">Mensajes</h1>
              <span className="text-xs font-medium text-gray-500">
                {conversations.length} {conversations.length === 1 ? 'chat' : 'chats'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingConversations ? (
                <div className="p-6 text-center text-gray-500 text-sm">Cargando conversaciones...</div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <FiMessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="font-medium text-gray-700 text-sm">Sin conversaciones activas</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Explora profesionales o acepta una propuesta para iniciar un chat.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="mt-4 px-4 py-2 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 transition"
                  >
                    Explorar trabajadores
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {conversations.map((conv) => {
                    const other = conv.otro_usuario;
                    const isSelected = String(conv.id) === String(conversacionId);
                    const lastText = conv.ultimo_mensaje?.contenido || 'Sin mensajes todavía';
                    const unread = conv.mensajes_no_leidos || 0;

                    return (
                      <button
                        type="button"
                        key={conv.id}
                        onClick={() => navigate(`/chat/${conv.id}`)}
                        className={`w-full text-left p-4 flex items-start gap-3 transition ${
                          isSelected
                            ? 'bg-red-50 border-l-4 border-red-600'
                            : 'hover:bg-gray-50 border-l-4 border-transparent'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {other?.foto_perfil ? (
                            <img
                              src={buildMediaUrl(other.foto_perfil)}
                              alt={other.nombre_completo || other.nombre}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FiUser className="w-5 h-5 text-gray-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-sm text-gray-900 truncate">
                              {other?.nombre_completo || other?.nombre || 'Usuario'}
                            </p>
                            {conv.ultimo_mensaje?.created_at && (
                              <span className="text-[11px] text-gray-400 flex-shrink-0">
                                {formatTime(conv.ultimo_mensaje.created_at)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <p className="text-xs text-gray-600 truncate">{lastText}</p>
                            {unread > 0 && (
                              <span className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-semibold rounded-full flex-shrink-0">
                                {unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ÁREA DE CONVERSACIÓN */}
          <div className={`${conversacionId ? 'flex' : 'hidden md:flex'} flex-1 flex-col bg-gray-50`}>
            {!conversacionId ? (
              <div className="flex-1 flex items-center justify-center p-8">
                <div className="text-center max-w-sm">
                  <FiMessageSquare className="w-14 h-14 text-gray-300 mx-auto mb-4" />
                  <h2 className="text-lg font-semibold text-gray-800">Selecciona una conversación</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Coordina detalles, horarios y cotizaciones directamente con clientes o trabajadores.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* HEADER */}
                <div className="bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate('/chat')}
                      className="md:hidden p-2 hover:bg-gray-100 rounded-lg text-gray-700"
                      aria-label="Volver a conversaciones"
                    >
                      <FiArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden flex-shrink-0">
                      {selectedConversation?.otro_usuario?.foto_perfil ? (
                        <img
                          src={buildMediaUrl(selectedConversation.otro_usuario.foto_perfil)}
                          alt={selectedConversation.otro_usuario.nombre_completo}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <FiUser className="w-5 h-5 text-gray-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-bold text-gray-900 truncate">
                        {selectedConversation?.otro_usuario?.nombre_completo ||
                          selectedConversation?.otro_usuario?.nombre ||
                          'Conversación'}
                      </h2>
                      <p className="text-xs text-gray-500 truncate capitalize">
                        {selectedConversation?.otro_usuario?.rol || 'Usuario'}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                      wsConnected
                        ? 'bg-green-50 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                    title={wsConnected ? 'Conectado en tiempo real' : 'Sincronización HTTP activa'}
                  >
                    {wsConnected ? <FiWifi className="w-3.5 h-3.5" /> : <FiWifiOff className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{wsConnected ? 'Tiempo real' : 'Conectado'}</span>
                  </div>
                </div>

                {/* MENSAJES */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center py-12 text-gray-500 text-sm gap-2">
                      <FiLoader className="w-4 h-4 animate-spin" /> Cargando mensajes...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-gray-500 py-12 text-sm">
                      Envía el primer mensaje para comenzar la conversación.
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isSent = msg.remitente?.id === user?.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isSent ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[80%] sm:max-w-md px-4 py-2.5 rounded-2xl shadow-sm ${
                              isSent
                                ? 'bg-red-600 text-white rounded-br-sm'
                                : 'bg-white text-gray-900 border border-gray-200 rounded-bl-sm'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words">{msg.contenido}</p>
                            <p
                              className={`text-[11px] mt-1 text-right ${
                                isSent ? 'text-red-100' : 'text-gray-400'
                              }`}
                            >
                              {formatTime(msg.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* INPUT */}
                <div className="bg-white border-t border-gray-200 p-4">
                  <form onSubmit={handleSendMessage} className="flex gap-3">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Escribe un mensaje..."
                      maxLength={2000}
                      disabled={isSending}
                      className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={isSending || !newMessage.trim()}
                      className="px-5 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition flex items-center gap-2 text-sm font-semibold"
                    >
                      {isSending ? (
                        <FiLoader className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <FiSend className="w-4 h-4" />
                          <span className="hidden sm:inline">Enviar</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
