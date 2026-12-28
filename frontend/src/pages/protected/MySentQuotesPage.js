import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import api, { normalizeList } from '../../services/api';
import {
  FiBriefcase,
  FiMessageCircle,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiArrowRight,
  FiMapPin,
} from 'react-icons/fi';

export default function MySentQuotesPage() {
  const navigate = useNavigate();
  const [openingChatFor, setOpeningChatFor] = useState(null);

  const { data: quotesData = [], isLoading } = useQuery({
    queryKey: ['my-sent-quotes'],
    queryFn: async () => {
      const response = await api.get('/trabajos/cotizaciones/mis_propuestas/');
      return normalizeList(response.data);
    },
  });

  const handleContactClient = async (clientId) => {
    if (!clientId) return;
    setOpeningChatFor(clientId);
    try {
      const response = await api.post('/chat/conversaciones/iniciar_chat/', {
        usuario_id: clientId,
      });
      navigate(`/chat/${response.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo iniciar la conversación');
    } finally {
      setOpeningChatFor(null);
    }
  };

  const quotesByStatus = useMemo(() => {
    const grouped = { pendiente: [], aceptada: [], rechazada: [] };
    quotesData.forEach((quote) => {
      const status = quote.estado || 'pendiente';
      if (grouped[status]) grouped[status].push(quote);
    });
    return grouped;
  }, [quotesData]);

  const stats = useMemo(() => ({
    total: quotesData.length,
    pendiente: quotesByStatus.pendiente.length,
    aceptada: quotesByStatus.aceptada.length,
    rechazada: quotesByStatus.rechazada.length,
  }), [quotesData, quotesByStatus]);

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Mis Propuestas</h1>
          <p className="text-gray-600 text-sm mt-1">
            Seguimiento de las cotizaciones que has enviado a solicitudes de clientes.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-blue-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Total</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-amber-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Pendientes</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.pendiente}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-green-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Aceptadas</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.aceptada}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-red-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Rechazadas</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.rechazada}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-gray-500 text-sm">Cargando propuestas...</div>
        ) : stats.total === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <FiBriefcase className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-700 font-semibold">Aún no has enviado propuestas</p>
            <p className="text-gray-500 text-sm mt-1">
              Explora las solicitudes disponibles en tu categoría para enviar tu primera cotización.
            </p>
            <button
              type="button"
              onClick={() => navigate('/solicitudes-disponibles')}
              className="mt-5 px-5 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition text-sm"
            >
              Ver solicitudes disponibles
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {quotesByStatus.aceptada.length > 0 && (
              <div>
                <h2 className="text-base font-bold text-green-700 mb-3 flex items-center gap-2">
                  <FiCheckCircle className="w-4 h-4" /> Aceptadas ({quotesByStatus.aceptada.length})
                </h2>
                <div className="space-y-4">
                  {quotesByStatus.aceptada.map((quote) => (
                    <QuoteCard
                      key={quote.id}
                      quote={quote}
                      navigate={navigate}
                      onContact={handleContactClient}
                      openingChatFor={openingChatFor}
                    />
                  ))}
                </div>
              </div>
            )}

            {quotesByStatus.pendiente.length > 0 && (
              <div>
                <h2 className="text-base font-bold text-amber-700 mb-3 flex items-center gap-2">
                  <FiClock className="w-4 h-4" /> Pendientes ({quotesByStatus.pendiente.length})
                </h2>
                <div className="space-y-4">
                  {quotesByStatus.pendiente.map((quote) => (
                    <QuoteCard
                      key={quote.id}
                      quote={quote}
                      navigate={navigate}
                      onContact={handleContactClient}
                      openingChatFor={openingChatFor}
                    />
                  ))}
                </div>
              </div>
            )}

            {quotesByStatus.rechazada.length > 0 && (
              <div>
                <h2 className="text-base font-bold text-red-700 mb-3 flex items-center gap-2">
                  <FiXCircle className="w-4 h-4" /> Rechazadas ({quotesByStatus.rechazada.length})
                </h2>
                <div className="space-y-4">
                  {quotesByStatus.rechazada.map((quote) => (
                    <QuoteCard
                      key={quote.id}
                      quote={quote}
                      navigate={navigate}
                      onContact={handleContactClient}
                      openingChatFor={openingChatFor}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function QuoteCard({ quote, navigate, onContact, openingChatFor }) {
  const clientId = quote.trabajo?.cliente?.id;
  const modalityLabel =
    quote.trabajo?.modalidad === 'domicilio'
      ? 'A domicilio'
      : quote.trabajo?.modalidad === 'presencial'
      ? 'Presencial'
      : 'Remoto';

  return (
    <div
      className={`bg-white rounded-xl shadow-sm border border-gray-200 border-l-4 p-6 ${
        quote.estado === 'aceptada'
          ? 'border-l-green-600'
          : quote.estado === 'rechazada'
          ? 'border-l-red-500'
          : 'border-l-amber-500'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
        <div className="md:col-span-2">
          <h3 className="text-lg font-bold text-gray-900 mb-1">{quote.trabajo?.titulo}</h3>
          <p className="text-gray-600 text-sm mb-4 line-clamp-2">{quote.trabajo?.descripcion}</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-gray-400 uppercase font-semibold">Cliente</p>
              <p className="font-semibold text-gray-900 mt-0.5">
                {quote.trabajo?.cliente?.nombre_completo || quote.trabajo?.cliente?.nombre}
              </p>
            </div>
            <div>
              <p className="text-gray-400 uppercase font-semibold">Municipio</p>
              <p className="font-semibold text-gray-900 mt-0.5 flex items-center gap-1">
                <FiMapPin className="w-3.5 h-3.5 text-gray-400" /> {quote.trabajo?.municipio}
              </p>
            </div>
            <div>
              <p className="text-gray-400 uppercase font-semibold">Categoría</p>
              <p className="font-semibold text-gray-900 mt-0.5">{quote.trabajo?.categoria}</p>
            </div>
            <div>
              <p className="text-gray-400 uppercase font-semibold">Modalidad</p>
              <p className="font-semibold text-gray-900 mt-0.5">{modalityLabel}</p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <p className="text-gray-500 text-xs">Tu propuesta</p>
            <p className="text-2xl font-bold text-red-600">${quote.precio} MXN</p>
          </div>
          <span
            className={`mt-3 px-3 py-1 rounded-full text-xs font-semibold text-center capitalize ${
              quote.estado === 'aceptada'
                ? 'bg-green-100 text-green-700'
                : quote.estado === 'rechazada'
                ? 'bg-red-100 text-red-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {quote.estado}
          </span>
        </div>
      </div>

      <div className="py-3 border-t border-gray-100 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div>
          <p className="text-gray-400">Tiempo estimado</p>
          <p className="font-semibold text-gray-900">
            {quote.tiempo_estimado_horas ? `${quote.tiempo_estimado_horas} horas` : 'No especificado'}
          </p>
        </div>
        <div>
          <p className="text-gray-400">Materiales</p>
          <p className="font-semibold text-gray-900">
            {quote.incluye_materiales ? 'Incluidos' : 'No incluidos'}
          </p>
        </div>
        <div>
          <p className="text-gray-400">Vigencia</p>
          <p className="font-semibold text-gray-900">{quote.vigencia_horas || 24} horas</p>
        </div>
        <div>
          <p className="text-gray-400">Fecha estimada</p>
          <p className="font-semibold text-gray-900">
            {quote.fecha_estimada ? new Date(quote.fecha_estimada).toLocaleDateString('es-MX') : 'A convenir'}
          </p>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-gray-100">
        <p className="text-xs text-gray-400 mb-1">Descripción de tu propuesta</p>
        <p className="text-sm text-gray-700">{quote.descripcion}</p>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {quote.estado === 'aceptada' && (
          <>
            <button
              type="button"
              onClick={() => onContact(clientId)}
              disabled={openingChatFor === clientId}
              className="flex-1 py-2.5 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              <FiMessageCircle className="w-4 h-4" />
              {openingChatFor === clientId ? 'Abriendo chat...' : 'Contactar al cliente'}
            </button>
            {quote.trabajo?.id && (
              <button
                type="button"
                onClick={() => navigate(`/mis-solicitudes/${quote.trabajo.id}`)}
                className="px-4 py-2.5 bg-gray-100 text-gray-800 font-semibold rounded-lg hover:bg-gray-200 transition flex items-center gap-1.5 text-sm"
              >
                Ver solicitud <FiArrowRight className="w-4 h-4" />
              </button>
            )}
          </>
        )}
        {quote.estado === 'pendiente' && (
          <p className="text-xs text-gray-500">En espera de respuesta del cliente.</p>
        )}
        {quote.estado === 'rechazada' && (
          <button
            type="button"
            onClick={() => navigate('/solicitudes-disponibles')}
            className="px-4 py-2 bg-gray-100 text-gray-800 font-semibold rounded-lg hover:bg-gray-200 transition flex items-center gap-2 text-sm"
          >
            <FiBriefcase className="w-4 h-4" /> Ver más solicitudes
          </button>
        )}
      </div>
    </div>
  );
}
