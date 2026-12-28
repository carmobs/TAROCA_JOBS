import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import api, { buildMediaUrl } from '../../services/api';
import {
  FaSearch,
  FaUser,
  FaComments,
  FaBell,
  FaBars,
  FaTimes,
  FaSignOutAlt,
  FaTachometerAlt,
  FaBriefcase,
  FaFileAlt,
  FaCheckDouble,
} from 'react-icons/fa';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: async () => {
      const response = await api.get('/notificaciones/no_leidas/');
      return response.data;
    },
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  const { data: unreadChatData } = useQuery({
    queryKey: ['unread-messages'],
    queryFn: async () => {
      const response = await api.get('/chat/conversaciones/resumen_no_leidos/');
      return response.data;
    },
    enabled: isAuthenticated,
    refetchInterval: 20000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id) => {
      await api.post(`/notificaciones/${id}/marcar_leida/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notificaciones/marcar_todas_leidas/');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unread-notifications'] });
    },
  });

  const unreadNotifCount = notifData?.count || 0;
  const unreadNotifs = notifData?.notificaciones || [];
  const unreadChatCount = unreadChatData?.unread_count || 0;

  const handleLogout = () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const query = e.target.search.value;
    setMobileMenuOpen(false);
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    } else {
      navigate('/search');
    }
  };

  const handleNotifClick = (notif) => {
    markReadMutation.mutate(notif.id);
    setNotifMenuOpen(false);
    if (notif.enlace) {
      navigate(notif.enlace);
    }
  };

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
      <div className="container-custom">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-9 h-9 bg-red-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">T</span>
            </div>
            <span className="font-bold text-xl text-gray-900">
              Taroca<span className="text-red-600">Jobs</span>
            </span>
          </Link>

          {/* Barra de búsqueda (Desktop) */}
          <div className="hidden md:block flex-1 max-w-xl mx-8">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                name="search"
                placeholder="Buscar trabajadores o servicios..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-sm" />
            </form>
          </div>

          {/* Menú Desktop */}
          <div className="hidden md:flex items-center space-x-5">
            <Link to="/search" className="text-sm font-medium text-gray-700 hover:text-red-600 transition">
              Explorar
            </Link>

            {isAuthenticated ? (
              <>
                <Link
                  to="/chat"
                  className="text-gray-700 hover:text-red-600 transition relative p-1"
                  aria-label="Mensajes"
                >
                  <FaComments className="text-xl" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-1 -right-1.5 bg-red-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                      {unreadChatCount > 9 ? '9+' : unreadChatCount}
                    </span>
                  )}
                </Link>

                {/* Notificaciones reales */}
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifMenuOpen((prev) => !prev)}
                    className="text-gray-700 hover:text-red-600 transition relative p-1"
                    aria-label="Notificaciones"
                  >
                    <FaBell className="text-xl" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -top-1 -right-1.5 bg-red-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                        {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                      </span>
                    )}
                  </button>

                  {notifMenuOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50">
                      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                        <span className="font-semibold text-sm text-gray-900">
                          Notificaciones ({unreadNotifCount})
                        </span>
                        {unreadNotifCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllReadMutation.mutate()}
                            className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1"
                          >
                            <FaCheckDouble /> Marcar todas
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                        {unreadNotifs.length === 0 ? (
                          <p className="p-5 text-center text-sm text-gray-500">
                            No tienes notificaciones sin leer.
                          </p>
                        ) : (
                          unreadNotifs.map((notif) => (
                            <button
                              type="button"
                              key={notif.id}
                              onClick={() => handleNotifClick(notif)}
                              className="w-full text-left px-4 py-3 hover:bg-gray-50 transition"
                            >
                              <p className="text-sm font-semibold text-gray-900 line-clamp-1">
                                {notif.titulo}
                              </p>
                              <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">
                                {notif.mensaje}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Menú de usuario */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    className="flex items-center space-x-2 text-gray-700 hover:text-red-600 transition"
                  >
                    <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center overflow-hidden">
                      {user?.foto_perfil ? (
                        <img
                          src={buildMediaUrl(user.foto_perfil)}
                          alt={user?.nombre}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <FaUser className="text-white text-xs" />
                      )}
                    </div>
                    <span className="font-medium text-sm">{user?.nombre}</span>
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-2 border-b border-gray-100 mb-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {user?.nombre_completo || user?.nombre}
                        </p>
                        <p className="text-xs text-gray-500 capitalize">{user?.rol}</p>
                      </div>

                      <Link
                        to={user?.rol === 'trabajador' ? '/dashboard' : '/register-worker'}
                        className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <FaTachometerAlt className="text-gray-400" />
                        <span>{user?.rol === 'trabajador' ? 'Panel de control' : 'Convertirme en trabajador'}</span>
                      </Link>
                      <Link
                        to="/mi-perfil"
                        className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <FaUser className="text-gray-400" />
                        <span>Mi Perfil</span>
                      </Link>
                      <Link
                        to="/mis-solicitudes"
                        className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <FaBriefcase className="text-gray-400" />
                        <span>Mis Solicitudes</span>
                      </Link>
                      {user?.rol === 'trabajador' && (
                        <>
                          <Link
                            to="/solicitudes-disponibles"
                            className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <FaBriefcase className="text-gray-400" />
                            <span>Solicitudes disponibles</span>
                          </Link>
                          <Link
                            to="/mis-propuestas"
                            className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <FaFileAlt className="text-gray-400" />
                            <span>Mis propuestas</span>
                          </Link>
                        </>
                      )}
                      <hr className="my-2 border-gray-100" />
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2"
                      >
                        <FaSignOutAlt />
                        <span>Cerrar Sesión</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-red-600 transition">
                  Iniciar Sesión
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition"
                >
                  Registrarse
                </Link>
              </>
            )}
          </div>

          {/* Botón menú móvil */}
          <button
            type="button"
            className="md:hidden text-gray-700 p-2"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Abrir menú"
          >
            {mobileMenuOpen ? <FaTimes className="text-xl" /> : <FaBars className="text-xl" />}
          </button>
        </div>

        {/* Menú móvil */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 pt-2 border-t border-gray-100">
            <form onSubmit={handleSearch} className="relative mb-3">
              <input
                type="text"
                name="search"
                placeholder="Buscar trabajadores..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
              />
              <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-sm" />
            </form>

            {isAuthenticated ? (
              <div className="space-y-1 text-sm">
                <Link to="/search" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700">
                  Explorar
                </Link>
                <Link
                  to={user?.rol === 'trabajador' ? '/dashboard' : '/register-worker'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 text-gray-700"
                >
                  {user?.rol === 'trabajador' ? 'Panel de control' : 'Convertirme en trabajador'}
                </Link>
                <Link to="/chat" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700">
                  Mensajes {unreadChatCount > 0 ? `(${unreadChatCount})` : ''}
                </Link>
                <Link to="/mi-perfil" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700">
                  Mi Perfil
                </Link>
                <Link to="/mis-solicitudes" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700">
                  Mis Solicitudes
                </Link>
                {user?.rol === 'trabajador' && (
                  <>
                    <Link
                      to="/solicitudes-disponibles"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-2 text-gray-700"
                    >
                      Solicitudes disponibles
                    </Link>
                    <Link
                      to="/mis-propuestas"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block py-2 text-gray-700"
                    >
                      Mis propuestas
                    </Link>
                  </>
                )}
                <button type="button" onClick={handleLogout} className="block w-full text-left py-2 text-red-600 font-medium">
                  Cerrar Sesión
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Link to="/search" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700 text-sm">
                  Explorar
                </Link>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-gray-700 text-sm">
                  Iniciar Sesión
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 bg-red-600 text-white text-center rounded-lg text-sm font-semibold"
                >
                  Registrarse
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
