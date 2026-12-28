import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { buildMediaUrl } from '../../services/api';
import { toast } from 'react-toastify';
import {
  FiArrowLeft,
  FiStar,
  FiMapPin,
  FiCheckCircle,
  FiMessageCircle,
  FiUser,
  FiClock,
  FiPackage,
  FiXCircle,
} from 'react-icons/fi';

const CATEGORIA_LABELS = {
  plomeria: 'Plomería',
  electricidad: 'Electricidad',
  carpinteria: 'Carpintería',
  albañileria: 'Albañilería',
  pintura: 'Pintura',
  jardineria: 'Jardinería',
  limpieza: 'Limpieza',
  mecanica: 'Mecánica',
  tecnologia: 'Tecnología',
  otros: 'Otros',
};

export default function JobDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [openingChatFor, setOpeningChatFor] = useState(null);

  const { data: job, isLoading: jobLoading } = useQuery({
    queryKey: ['job', String(jobId)],
    queryFn: async () => {
      const response = await api.get(`/trabajos/trabajos/${jobId}/`);
      return response.data;
    },
    staleTime: 1000 * 60 * 2,
  });

  const acceptQuotationMutation = useMutation({
    mutationFn: async (quotationId) => {
      const response = await api.post(`/trabajos/cotizaciones/${quotationId}/aceptar/`);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Cotización aceptada. Ya puedes coordinar por chat con el trabajador.');
      queryClient.invalidateQueries({ queryKey: ['job', String(jobId)] });
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || error.response?.data?.detail || 'No se pudo aceptar la cotización');
    },
  });

  const rejectQuotationMutation = useMutation({
    mutationFn: async (quotationId) => {
      const response = await api.post(`/trabajos/cotizaciones/${quotationId}/rechazar/`);
      return response.data;
    },
    onSuccess: () => {
      toast.info('Cotización rechazada');
      queryClient.invalidateQueries({ queryKey: ['job', String(jobId)] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || 'No se pudo rechazar la cotización');
    },
  });

  const completeJobMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/trabajos/trabajos/${jobId}/completar/`);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Solicitud marcada como completada');
      queryClient.invalidateQueries({ queryKey: ['job', String(jobId)] });
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || 'No se pudo completar la solicitud');
    },
  });

  const cancelJobMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/trabajos/trabajos/${jobId}/cancelar/`);
      return response.data;
    },
    onSuccess: () => {
      toast.info('Solicitud cancelada');
      queryClient.invalidateQueries({ queryKey: ['job', String(jobId)] });
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || 'No se pudo cancelar la solicitud');
    },
  });

  const handleOpenChat = async (targetUserId) => {
    if (!targetUserId) return;
    setOpeningChatFor(targetUserId);
    try {
      const response = await api.post('/chat/conversaciones/iniciar_chat/', {
        usuario_id: targetUserId,
      });
      navigate(`/chat/${response.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo abrir la conversación');
    } finally {
      setOpeningChatFor(null);
    }
  };

  if (jobLoading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 text-center text-gray-600 text-sm">
        Cargando solicitud...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <button
          type="button"
          onClick={() => navigate('/mis-solicitudes')}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-4 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver a solicitudes
        </button>
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-600">
          Solicitud no encontrada
        </div>
      </div>
    );
  }

  const quotations = Array.isArray(job.cotizaciones) ? job.cotizaciones : [];
  const acceptedQuotation = quotations.find((q) => q.estado === 'aceptada');
  const isOwner = Boolean(job.es_propietario);
  const createdDate = job.created_at ? new Date(job.created_at).toLocaleDateString('es-MX') : '';

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-4xl mx-auto px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-6 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver
        </button>

        {/* ENCABEZADO */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{job.titulo}</h1>
              {createdDate && (
                <p className="text-xs text-gray-500 mt-1">Publicada el {createdDate}</p>
              )}
            </div>
            <span
              className={`px-3 py-1 rounded-full font-semibold text-xs w-fit uppercase ${
                job.estado === 'abierto'
                  ? 'bg-blue-50 text-blue-700'
                  : job.estado === 'asignado'
                  ? 'bg-amber-50 text-amber-700'
                  : job.estado === 'completado'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {job.estado}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 pt-5 border-t border-gray-100 text-sm">
            <div>
              <p className="text-gray-500 text-xs">Categoría</p>
              <p className="font-semibold text-gray-900 mt-0.5">
                {CATEGORIA_LABELS[job.categoria] || job.categoria}
              </p>
            </div>
            <div>
              <p className="text-gray-500 text-xs">Municipio</p>
              <p className="font-semibold text-gray-900 flex items-center gap-1.5 mt-0.5">
                <FiMapPin className="w-4 h-4 text-gray-400" /> {job.municipio}
              </p>
            </div>
            <div>
              <p className="text-gray-500 text-xs">Presupuesto estimado</p>
              <p className="font-semibold text-gray-900 mt-0.5">
                {job.presupuesto_estimado ? `$${job.presupuesto_estimado} MXN` : 'A convenir'}
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-gray-100">
            <h2 className="font-semibold text-sm text-gray-900 mb-2">Descripción</h2>
            <p className="text-gray-700 text-sm leading-relaxed">{job.descripcion}</p>
            {job.detalles_adicionales && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <h3 className="font-semibold text-xs uppercase text-gray-500 mb-1">
                  Detalles adicionales
                </h3>
                <p className="text-gray-700 text-sm">{job.detalles_adicionales}</p>
              </div>
            )}
          </div>

          {/* Acciones del ciclo de vida del trabajo (solo cliente propietario) */}
          {isOwner && (job.estado === 'abierto' || job.estado === 'asignado') && (
            <div className="mt-6 pt-5 border-t border-gray-100 flex flex-wrap gap-3">
              {job.estado === 'asignado' && (
                <button
                  type="button"
                  onClick={() => completeJobMutation.mutate()}
                  disabled={completeJobMutation.isPending}
                  className="px-4 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition flex items-center gap-2 disabled:opacity-50"
                >
                  <FiCheckCircle className="w-4 h-4" />
                  {completeJobMutation.isPending ? 'Actualizando...' : 'Marcar trabajo como completado'}
                </button>
              )}
              <button
                type="button"
                onClick={() => cancelJobMutation.mutate()}
                disabled={cancelJobMutation.isPending}
                className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-200 transition flex items-center gap-2 disabled:opacity-50"
              >
                <FiXCircle className="w-4 h-4" />
                {cancelJobMutation.isPending ? 'Cancelando...' : 'Cancelar solicitud'}
              </button>
            </div>
          )}

          {/* Si el usuario actual es el trabajador asignado, acceso directo a chatear con el cliente */}
          {!isOwner && job.cliente?.id && (
            <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
              <div className="text-sm">
                <span className="text-gray-500">Cliente: </span>
                <span className="font-semibold text-gray-900">
                  {job.cliente.nombre_completo || job.cliente.nombre}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenChat(job.cliente.id)}
                disabled={openingChatFor === job.cliente.id}
                className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition flex items-center gap-2 disabled:opacity-50"
              >
                <FiMessageCircle className="w-4 h-4" />
                {openingChatFor === job.cliente.id ? 'Abriendo chat...' : 'Chatear con el cliente'}
              </button>
            </div>
          )}
        </div>

        {/* COTIZACIONES */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">
            {isOwner ? `Propuestas recibidas (${quotations.length})` : 'Tu propuesta'}
          </h2>
          <p className="text-xs text-gray-500 mb-6">
            {isOwner
              ? 'Compara las propuestas recibidas. Al aceptar una, la solicitud pasa a estado asignado y podrás coordinar por chat.'
              : 'Detalle de la cotización enviada para esta solicitud.'}
          </p>

          {acceptedQuotation && isOwner && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-green-800 font-semibold text-sm">
                <FiCheckCircle className="w-4 h-4" /> Propuesta aceptada
              </div>
              <p className="text-green-700 text-xs mt-1">
                Coordina fecha, horario y pago directamente con el trabajador mediante el chat integrado.
              </p>
            </div>
          )}

          {quotations.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-gray-600 text-sm">Aún no hay propuestas registradas.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {quotations.map((quotation) => {
                const workerUserId = quotation.trabajador?.usuario?.id;
                const workerProfileId = quotation.trabajador?.id;

                return (
                  <div
                    key={quotation.id}
                    className="border border-gray-200 rounded-xl p-5 hover:border-gray-300 transition"
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {quotation.trabajador?.foto_perfil ? (
                            <img
                              src={buildMediaUrl(quotation.trabajador.foto_perfil)}
                              alt={quotation.trabajador.usuario?.nombre_completo}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FiUser className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900 text-sm">
                            {quotation.trabajador?.usuario?.nombre_completo ||
                              quotation.trabajador?.usuario?.nombre}
                          </h3>
                          <div className="flex items-center gap-1 mt-1 text-xs text-gray-600">
                            <FiStar className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            <span>
                              {Number(quotation.trabajador?.calificacion_promedio || 0).toFixed(1)} (
                              {quotation.trabajador?.total_resenas || 0} reseñas)
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                          quotation.estado === 'aceptada'
                            ? 'bg-green-50 text-green-700'
                            : quotation.estado === 'rechazada'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {quotation.estado}
                      </span>
                    </div>

                    <div className="mb-4 pb-4 border-b border-gray-100">
                      <p className="text-xs text-gray-500">Precio propuesto</p>
                      <p className="text-2xl font-bold text-red-600">${quotation.precio} MXN</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Vigencia de {quotation.vigencia_horas || 24} horas.
                      </p>
                    </div>

                    {quotation.descripcion && (
                      <div className="mb-4 pb-4 border-b border-gray-100">
                        <p className="text-xs font-semibold text-gray-500 mb-1">Detalles</p>
                        <p className="text-sm text-gray-700">{quotation.descripcion}</p>
                      </div>
                    )}

                    {(quotation.tiempo_estimado_horas || quotation.incluye_materiales) && (
                      <div className="mb-4 pb-4 border-b border-gray-100 flex flex-wrap gap-4 text-xs text-gray-700">
                        {quotation.tiempo_estimado_horas && (
                          <span className="inline-flex items-center gap-1.5">
                            <FiClock className="w-3.5 h-3.5 text-gray-400" />
                            Tiempo estimado: <strong>{quotation.tiempo_estimado_horas}h</strong>
                          </span>
                        )}
                        {quotation.incluye_materiales && (
                          <span className="inline-flex items-center gap-1.5">
                            <FiPackage className="w-3.5 h-3.5 text-gray-400" />
                            <strong>Incluye materiales</strong>
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-xs text-gray-400 mb-4">
                      Enviada el {new Date(quotation.created_at).toLocaleDateString('es-MX')}
                    </p>

                    {isOwner && quotation.estado === 'pendiente' && job.estado === 'abierto' && (
                      <div className="flex flex-wrap gap-2">
                        {workerProfileId && (
                          <button
                            type="button"
                            onClick={() => navigate(`/perfil/${workerProfileId}`)}
                            className="flex-1 py-2 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition text-sm"
                          >
                            Ver perfil
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => rejectQuotationMutation.mutate(quotation.id)}
                          disabled={rejectQuotationMutation.isPending}
                          className="px-4 py-2 bg-white border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition text-sm disabled:opacity-50"
                        >
                          Rechazar
                        </button>
                        <button
                          type="button"
                          onClick={() => acceptQuotationMutation.mutate(quotation.id)}
                          disabled={acceptQuotationMutation.isPending}
                          className="flex-1 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition text-sm disabled:opacity-50"
                        >
                          {acceptQuotationMutation.isPending ? 'Aceptando...' : 'Aceptar propuesta'}
                        </button>
                      </div>
                    )}

                    {isOwner && quotation.estado === 'aceptada' && workerUserId && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenChat(workerUserId)}
                          disabled={openingChatFor === workerUserId}
                          className="flex-1 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                        >
                          <FiMessageCircle className="w-4 h-4" />
                          {openingChatFor === workerUserId ? 'Abriendo chat...' : 'Contactar por chat'}
                        </button>
                        {job.estado === 'completado' && workerProfileId && (
                          <button
                            type="button"
                            onClick={() => navigate(`/perfil/${workerProfileId}`)}
                            className="px-4 py-2.5 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition text-sm"
                          >
                            Dejar reseña
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
