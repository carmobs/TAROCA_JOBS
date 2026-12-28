import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import api, { buildMediaUrl, normalizeList } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  FiStar,
  FiMapPin,
  FiArrowLeft,
  FiBriefcase,
  FiCheckCircle,
  FiMessageCircle,
  FiImage,
  FiVideo,
  FiUser,
  FiClock,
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

export default function WorkerPublicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const [startingChat, setStartingChat] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    calificacion: 5,
    titulo: '',
    comentario: '',
  });

  const { data: worker, isLoading: workerLoading } = useQuery({
    queryKey: ['worker', id],
    queryFn: async () => {
      const response = await api.get(`/perfiles/trabajadores/${id}/`);
      return response.data;
    },
  });

  const { data: reviewsData = [] } = useQuery({
    queryKey: ['reviews', id],
    queryFn: async () => {
      const response = await api.get(`/resenas/?trabajador=${id}`);
      return normalizeList(response.data);
    },
    enabled: Boolean(id),
  });

  const createReviewMutation = useMutation({
    mutationFn: async (payload) => {
      const response = await api.post('/resenas/', payload);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Reseña publicada correctamente');
      setReviewForm({ calificacion: 5, titulo: '', comentario: '' });
      queryClient.invalidateQueries({ queryKey: ['reviews', id] });
      queryClient.invalidateQueries({ queryKey: ['worker', id] });
    },
    onError: (error) => {
      const data = error.response?.data;
      const msg =
        (Array.isArray(data) && data[0]) ||
        data?.non_field_errors?.[0] ||
        data?.detail ||
        data?.error ||
        'No se pudo publicar la reseña';
      toast.error(msg);
    },
  });

  const handleContact = async () => {
    if (!isAuthenticated) {
      toast.info('Inicia sesión para enviar un mensaje');
      navigate('/login');
      return;
    }
    if (!worker?.usuario?.id) return;
    if (worker.usuario.id === user?.id) {
      toast.info('Este es tu propio perfil');
      return;
    }

    setStartingChat(true);
    try {
      const response = await api.post('/chat/conversaciones/iniciar_chat/', {
        usuario_id: worker.usuario.id,
      });
      navigate(`/chat/${response.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo iniciar la conversación');
    } finally {
      setStartingChat(false);
    }
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewForm.titulo.trim() || !reviewForm.comentario.trim()) {
      toast.error('Completa el título y el comentario de tu reseña');
      return;
    }
    createReviewMutation.mutate({
      trabajador: Number(id),
      calificacion: Number(reviewForm.calificacion),
      titulo: reviewForm.titulo.trim(),
      comentario: reviewForm.comentario.trim(),
    });
  };

  if (workerLoading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 text-center text-gray-600 text-sm">
        Cargando perfil profesional...
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-4 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver
        </button>
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-600">Trabajador no encontrado</p>
        </div>
      </div>
    );
  }

  const portfolioItems = worker.portafolios || [];
  const zonaServicio = Array.isArray(worker.zona_servicio) ? worker.zona_servicio : [];
  const especialidades = Array.isArray(worker.especialidades) ? worker.especialidades : [];
  const modalidades = Array.isArray(worker.modalidades_servicio) ? worker.modalidades_servicio : [];
  const certificaciones = Array.isArray(worker.certificaciones) ? worker.certificaciones : [];
  const idiomas = Array.isArray(worker.idiomas) ? worker.idiomas : [];
  const isOwnProfile = Boolean(user?.id && worker.usuario?.id === user.id);
  const alreadyReviewed = reviewsData.some((r) => r.cliente?.id === user?.id);
  const rating = Number(worker.calificacion_promedio || 0);

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-5xl mx-auto px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-6 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver
        </button>

        {/* ENCABEZADO */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
          <div className="h-44 bg-gradient-to-r from-gray-800 to-red-700">
            {worker.foto_portada && (
              <img
                src={buildMediaUrl(worker.foto_portada)}
                alt="Portada profesional"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="px-6 py-6">
            <div className="flex flex-col md:flex-row gap-6 md:items-start">
              <div className="w-28 h-28 rounded-xl bg-gray-100 flex-shrink-0 flex items-center justify-center -mt-16 border-4 border-white shadow-md overflow-hidden">
                {worker.foto_perfil ? (
                  <img
                    src={buildMediaUrl(worker.foto_perfil)}
                    alt={worker.usuario?.nombre_completo}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <FiUser className="w-10 h-10 text-gray-400" />
                )}
              </div>

              <div className="flex-1">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-3">
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                      {worker.usuario?.nombre_completo || worker.usuario?.nombre || 'Profesional'}
                    </h1>
                    <p className="text-base text-gray-600 mt-0.5">
                      {worker.titulo_profesional || CATEGORIA_LABELS[worker.categoria] || 'Servicio profesional'}
                    </p>
                  </div>
                  {worker.verificado && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 text-xs font-semibold rounded-full w-fit">
                      <FiCheckCircle className="w-4 h-4" /> Perfil verificado
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-5 mb-6 text-sm text-gray-600">
                  <div className="flex items-center gap-1.5">
                    <FiStar className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span className="font-semibold text-gray-900">
                      {rating > 0 ? rating.toFixed(1) : 'Sin calificación'}
                    </span>
                    <span>({worker.total_resenas || reviewsData.length} reseñas)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FiMapPin className="w-4 h-4 text-gray-400" />
                    <span>{worker.ubicacion || 'Colima, México'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FiClock className="w-4 h-4 text-gray-400" />
                    <span>Responde en {worker.tiempo_respuesta_horas || 24}h</span>
                  </div>
                </div>

                {!isOwnProfile && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/solicitar/${worker.id}`)}
                      className="px-5 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition flex items-center gap-2 text-sm"
                    >
                      <FiBriefcase className="w-4 h-4" /> Solicitar servicio
                    </button>
                    <button
                      type="button"
                      onClick={handleContact}
                      disabled={startingChat}
                      className="px-5 py-2.5 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition flex items-center gap-2 text-sm disabled:opacity-50"
                    >
                      <FiMessageCircle className="w-4 h-4" />
                      {startingChat ? 'Abriendo chat...' : 'Contactar por chat'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CONTENIDO */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Sobre este profesional</h2>
              <p className="text-gray-700 text-sm leading-relaxed">
                {worker.descripcion || 'Profesional disponible para servicios locales en Colima.'}
              </p>
            </div>

            {portfolioItems.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <FiImage className="w-5 h-5 text-red-600" /> Portafolio reciente
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {portfolioItems.map((item) => (
                    <div key={item.id} className="border border-gray-200 rounded-lg overflow-hidden bg-white">
                      <div className="h-44 bg-gray-100">
                        {item.tipo_media === 'video' ? (
                          <video
                            src={buildMediaUrl(item.archivo)}
                            controls
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={buildMediaUrl(item.archivo)}
                            alt={item.titulo}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-1">
                          {item.tipo_media === 'video' ? (
                            <FiVideo className="text-red-600 w-4 h-4" />
                          ) : (
                            <FiImage className="text-red-600 w-4 h-4" />
                          )}
                          <h3 className="font-semibold text-sm text-gray-900">{item.titulo}</h3>
                        </div>
                        {item.descripcion && (
                          <p className="text-xs text-gray-600 leading-relaxed">{item.descripcion}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(especialidades.length > 0 || worker.categoria) && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Servicios y especialidades</h2>
                <div className="flex flex-wrap gap-2">
                  {especialidades.length > 0 ? (
                    especialidades.map((cat, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 bg-red-50 text-red-700 font-medium rounded-lg text-sm"
                      >
                        {typeof cat === 'string' ? cat : cat.nombre}
                      </span>
                    ))
                  ) : (
                    <span className="px-3 py-1.5 bg-red-50 text-red-700 font-medium rounded-lg text-sm">
                      {CATEGORIA_LABELS[worker.categoria] || worker.categoria}
                    </span>
                  )}
                </div>
              </div>
            )}

            {modalidades.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-3">Modalidades de servicio</h2>
                <div className="flex flex-wrap gap-2">
                  {modalidades.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm capitalize"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(certificaciones.length > 0 || idiomas.length > 0) && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-gray-900">Credenciales</h2>
                {certificaciones.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-gray-500 mb-2">Certificaciones</p>
                    <div className="flex flex-wrap gap-2">
                      {certificaciones.map((item, idx) => (
                        <span key={idx} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg text-sm">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {idiomas.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-gray-500 mb-2">Idiomas</p>
                    <div className="flex flex-wrap gap-2">
                      {idiomas.map((item, idx) => (
                        <span key={idx} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg text-sm">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {zonaServicio.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-3">Cobertura geográfica</h2>
                <div className="flex flex-wrap gap-2">
                  {zonaServicio.map((mun, idx) => (
                    <span key={idx} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg text-sm">
                      {mun}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* RESEÑAS */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-5">
                Reseñas ({reviewsData.length})
              </h2>

              {isAuthenticated && !isOwnProfile && !alreadyReviewed && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3"
                >
                  <p className="text-sm font-semibold text-gray-900">Dejar una reseña</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">Calificación:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setReviewForm((prev) => ({ ...prev, calificacion: star }))}
                        className="p-0.5"
                        aria-label={`Calificar con ${star} estrellas`}
                      >
                        <FiStar
                          className={`w-5 h-5 ${
                            star <= reviewForm.calificacion
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-gray-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reviewForm.titulo}
                    onChange={(e) => setReviewForm((prev) => ({ ...prev, titulo: e.target.value }))}
                    placeholder="Título breve de tu experiencia"
                    maxLength={200}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                  <textarea
                    value={reviewForm.comentario}
                    onChange={(e) => setReviewForm((prev) => ({ ...prev, comentario: e.target.value }))}
                    placeholder="Comparte detalles del trabajo realizado..."
                    rows={3}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                    required
                  />
                  <button
                    type="submit"
                    disabled={createReviewMutation.isPending}
                    className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition disabled:opacity-50"
                  >
                    {createReviewMutation.isPending ? 'Publicando...' : 'Publicar reseña'}
                  </button>
                </form>
              )}

              {reviewsData.length === 0 ? (
                <p className="text-gray-500 text-center py-6 text-sm">
                  Aún no hay reseñas para este profesional.
                </p>
              ) : (
                <div className="space-y-4">
                  {reviewsData.map((review) => (
                    <div key={review.id} className="pb-4 border-b border-gray-100 last:border-b-0">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-sm text-gray-900">
                              {review.cliente?.nombre_completo || review.cliente?.nombre || 'Cliente'}
                            </p>
                            {review.verificada && (
                              <span className="text-[11px] px-2 py-0.5 bg-green-50 text-green-700 rounded-full font-medium">
                                Verificada
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            {[...Array(5)].map((_, i) => (
                              <FiStar
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i < review.calificacion
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="text-xs text-gray-400">
                          {review.created_at
                            ? new Date(review.created_at).toLocaleDateString('es-MX')
                            : ''}
                        </span>
                      </div>
                      {review.titulo && (
                        <p className="font-semibold text-sm text-gray-800 mb-1">{review.titulo}</p>
                      )}
                      <p className="text-sm text-gray-700">{review.comentario}</p>
                      {review.respuesta && (
                        <div className="mt-3 pl-3 border-l-2 border-red-200 text-xs text-gray-600">
                          <p className="font-semibold text-gray-800">Respuesta del profesional:</p>
                          <p className="mt-0.5">{review.respuesta}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SIDEBAR */}
          <div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-20">
              <h3 className="font-bold text-gray-900 mb-4">Resumen de servicio</h3>

              <div className="space-y-3 mb-6 text-sm">
                <div>
                  <p className="text-gray-500 text-xs">Experiencia</p>
                  <p className="font-semibold text-gray-900">
                    {worker.experiencia_anos ? `${worker.experiencia_anos} años` : 'No especificada'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs">Tarifa estimada</p>
                  <p className="font-semibold text-gray-900">
                    {worker.tarifa_hora
                      ? `$${worker.tarifa_hora} MXN / hora`
                      : worker.tarifa_minima
                      ? `Desde $${worker.tarifa_minima} MXN`
                      : 'A convenir'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs">Trabajos completados</p>
                  <p className="font-semibold text-gray-900">{worker.total_trabajos || 0}</p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs">Disponibilidad</p>
                  <p className={`font-semibold ${worker.disponible ? 'text-green-600' : 'text-gray-500'}`}>
                    {worker.disponible ? 'Disponible' : 'No disponible'}
                  </p>
                </div>
              </div>

              {!isOwnProfile && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/solicitar/${worker.id}`)}
                    className="w-full py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition text-sm"
                  >
                    Solicitar servicio
                  </button>
                  <button
                    type="button"
                    onClick={handleContact}
                    disabled={startingChat}
                    className="w-full py-2.5 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition text-sm disabled:opacity-50"
                  >
                    {startingChat ? 'Abriendo chat...' : 'Enviar mensaje'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
