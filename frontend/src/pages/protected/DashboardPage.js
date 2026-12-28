import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api, { normalizeList } from '../../services/api';
import {
  FiBarChart2,
  FiBriefcase,
  FiMessageCircle,
  FiTrendingUp,
  FiMapPin,
  FiArrowRight,
} from 'react-icons/fi';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: openJobs = [] } = useQuery({
    queryKey: ['dashboard-open-jobs', user?.id],
    queryFn: async () => {
      try {
        const response = await api.get('/trabajos/trabajos/solicitudes_abiertas/');
        return normalizeList(response.data);
      } catch (error) {
        if (error.response?.status === 400 || error.response?.status === 404) return [];
        throw error;
      }
    },
    enabled: user?.rol === 'trabajador',
  });

  const { data: assignedJobs = [] } = useQuery({
    queryKey: ['dashboard-assigned-jobs', user?.id],
    queryFn: async () => {
      const response = await api.get('/trabajos/trabajos/mis_asignados/');
      return normalizeList(response.data);
    },
    enabled: user?.rol === 'trabajador',
  });

  const { data: sentQuotes = [] } = useQuery({
    queryKey: ['my-sent-quotes'],
    queryFn: async () => {
      try {
        const response = await api.get('/trabajos/cotizaciones/mis_propuestas/');
        return normalizeList(response.data);
      } catch (error) {
        if (error.response?.status === 403) return [];
        throw error;
      }
    },
    enabled: user?.rol === 'trabajador',
  });

  const { data: conversationsData = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const response = await api.get('/chat/conversaciones/');
      return normalizeList(response.data);
    },
  });

  const inProgressCount = assignedJobs.filter((j) => j.estado === 'asignado').length;

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Hola, {user?.nombre}
          </h1>
          <p className="text-gray-600 text-sm mt-1">Resumen de tu actividad como profesional</p>
        </div>

        {/* ESTADÍSTICAS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-xs uppercase font-semibold">Oportunidades</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{openJobs.length}</p>
              </div>
              <FiBriefcase className="w-8 h-8 text-blue-500 opacity-30" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-xs uppercase font-semibold">Asignados</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{inProgressCount}</p>
              </div>
              <FiBarChart2 className="w-8 h-8 text-green-500 opacity-30" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-amber-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-xs uppercase font-semibold">Propuestas</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{sentQuotes.length}</p>
              </div>
              <FiTrendingUp className="w-8 h-8 text-amber-500 opacity-30" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-red-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-xs uppercase font-semibold">Conversaciones</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{conversationsData.length}</p>
              </div>
              <FiMessageCircle className="w-8 h-8 text-red-500 opacity-30" />
            </div>
          </div>
        </div>

        {/* ACCESOS RÁPIDOS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Mi perfil y portafolio</h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Actualiza tus categorías, tarifas, zonas de servicio y proyectos recientes para destacar en el directorio.
            </p>
            <button
              type="button"
              onClick={() => navigate('/mi-perfil')}
              className="mt-4 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition"
            >
              Administrar perfil
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Solicitudes en tu categoría</h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Revisa nuevas solicitudes publicadas por clientes y envía cotizaciones directamente desde la plataforma.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/solicitudes-disponibles')}
                className="px-4 py-2 bg-gray-900 text-white text-sm font-semibold rounded-lg hover:bg-gray-800 transition"
              >
                Ver solicitudes abiertas
              </button>
              <button
                type="button"
                onClick={() => navigate('/mis-propuestas')}
                className="px-4 py-2 bg-gray-100 text-gray-800 text-sm font-semibold rounded-lg hover:bg-gray-200 transition"
              >
                Mis propuestas
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* OPORTUNIDADES RECIENTES */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FiBriefcase className="w-5 h-5 text-red-600" /> Solicitudes abiertas recientes
              </h2>
              <button
                type="button"
                onClick={() => navigate('/solicitudes-disponibles')}
                className="text-xs font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
              >
                Ver todas <FiArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {openJobs.length === 0 ? (
              <p className="text-gray-500 text-center py-8 text-sm">
                No hay solicitudes abiertas en tus categorías en este momento.
              </p>
            ) : (
              <div className="space-y-3">
                {openJobs.slice(0, 5).map((job) => (
                  <button
                    type="button"
                    key={job.id}
                    onClick={() => navigate(`/enviar-propuesta/${job.id}`)}
                    className="w-full text-left flex items-start justify-between gap-4 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                  >
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm text-gray-900 truncate">{job.titulo}</h3>
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2">{job.descripcion}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <FiMapPin className="w-3.5 h-3.5" /> {job.municipio}
                        </span>
                        <span className="uppercase font-semibold text-blue-600">{job.estado}</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-gray-900 flex-shrink-0">
                      {job.presupuesto_estimado ? `$${job.presupuesto_estimado}` : 'A convenir'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CONVERSACIONES RECIENTES */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FiMessageCircle className="w-5 h-5 text-red-600" /> Mensajes
              </h2>
              <button
                type="button"
                onClick={() => navigate('/chat')}
                className="text-xs font-semibold text-red-600 hover:text-red-700"
              >
                Abrir chat
              </button>
            </div>

            {conversationsData.length === 0 ? (
              <p className="text-gray-500 text-center py-8 text-sm">Sin conversaciones aún</p>
            ) : (
              <div className="space-y-2.5">
                {conversationsData.slice(0, 5).map((conv) => (
                  <button
                    type="button"
                    key={conv.id}
                    onClick={() => navigate(`/chat/${conv.id}`)}
                    className="w-full text-left p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-gray-900 text-sm truncate">
                        {conv.otro_usuario?.nombre_completo || conv.otro_usuario?.nombre || 'Usuario'}
                      </p>
                      {conv.mensajes_no_leidos > 0 && (
                        <span className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-semibold rounded-full">
                          {conv.mensajes_no_leidos}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                      {conv.ultimo_mensaje?.contenido || 'Sin mensajes'}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
