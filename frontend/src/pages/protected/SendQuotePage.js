import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';

export default function SendQuotePage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: job, isLoading: jobLoading } = useQuery({
    queryKey: ['job', String(jobId)],
    queryFn: async () => {
      const response = await api.get(`/trabajos/trabajos/${jobId}/`);
      return response.data;
    },
  });

  const [formData, setFormData] = useState({
    precio: '',
    descripcion: '',
    fecha_estimada: '',
    tiempo_estimado_horas: '',
    incluye_materiales: false,
    vigencia_horas: '24',
  });

  const sendQuoteMutation = useMutation({
    mutationFn: async (data) => {
      const response = await api.post(`/trabajos/trabajos/${jobId}/cotizaciones/`, data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Propuesta enviada exitosamente');
      queryClient.invalidateQueries({ queryKey: ['available-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['my-sent-quotes'] });
      navigate('/mis-propuestas');
    },
    onError: (error) => {
      const data = error.response?.data;
      let message = data?.error || data?.detail;
      if (!message && data && typeof data === 'object') {
        const firstKey = Object.keys(data)[0];
        const firstVal = data[firstKey];
        message = Array.isArray(firstVal) ? `${firstKey}: ${firstVal[0]}` : `${firstKey}: ${firstVal}`;
      }
      toast.error(message || error.message);
      setIsSubmitting(false);
    },
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.precio || parseFloat(formData.precio) <= 0) {
      toast.error('Ingresa un precio válido mayor a 0');
      return;
    }
    if (!formData.descripcion.trim()) {
      toast.error('Incluye detalles sobre tu propuesta');
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    if (formData.fecha_estimada && formData.fecha_estimada < today) {
      toast.error('La fecha estimada no puede ser anterior a hoy');
      return;
    }

    const payload = {
      precio: parseFloat(formData.precio),
      descripcion: formData.descripcion.trim(),
      incluye_materiales: formData.incluye_materiales,
      vigencia_horas: parseInt(formData.vigencia_horas, 10),
    };
    if (formData.fecha_estimada) payload.fecha_estimada = formData.fecha_estimada;
    if (formData.tiempo_estimado_horas) payload.tiempo_estimado_horas = parseInt(formData.tiempo_estimado_horas, 10);

    setIsSubmitting(true);
    sendQuoteMutation.mutate(payload);
  };

  if (jobLoading) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-12 text-center text-gray-500 text-sm">
        Cargando solicitud...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-4 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver
        </button>
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-600">
          Solicitud no encontrada
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-2xl mx-auto px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-red-600 hover:text-red-700 font-medium text-sm mb-6 flex items-center gap-2"
        >
          <FiArrowLeft className="w-4 h-4" /> Volver
        </button>

        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Enviar propuesta</h1>
          <p className="text-gray-600 text-sm mt-1">
            Presenta tu cotización con precio, alcance y disponibilidad para que el cliente pueda evaluarla.
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 border-l-4 border-l-red-600 p-5 mb-6">
          <h2 className="font-bold text-gray-900 mb-1">{job.titulo}</h2>
          <p className="text-gray-600 text-sm mb-3 line-clamp-3">{job.descripcion}</p>
          <div className="flex flex-wrap gap-6 text-xs text-gray-600">
            <span>Categoría: <strong className="text-gray-900">{job.categoria}</strong></span>
            <span>Municipio: <strong className="text-gray-900">{job.municipio}</strong></span>
            {job.presupuesto_estimado && (
              <span>Presupuesto ref.: <strong className="text-gray-900">${job.presupuesto_estimado} MXN</strong></span>
            )}
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex gap-3 text-sm text-blue-900">
          <FiAlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-blue-800">
            Si el cliente acepta tu propuesta, se habilitará el chat directo para confirmar horario, dirección exacta y método de pago.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Precio propuesto (MXN) *
            </label>
            <div className="flex items-center">
              <span className="px-3.5 py-2.5 bg-gray-100 text-gray-700 border border-r-0 border-gray-300 rounded-l-lg text-sm font-semibold">
                $
              </span>
              <input
                type="number"
                name="precio"
                value={formData.precio}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                min="1"
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-r-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Detalles de tu propuesta *
            </label>
            <textarea
              name="descripcion"
              value={formData.descripcion}
              onChange={handleChange}
              placeholder="Explica qué incluye el trabajo, garantías, alcance y consideraciones técnicas."
              rows={4}
              maxLength={1000}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Tiempo estimado (horas, opcional)
              </label>
              <input
                type="number"
                name="tiempo_estimado_horas"
                value={formData.tiempo_estimado_horas}
                onChange={handleChange}
                placeholder="4"
                min="1"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Fecha estimada de inicio (opcional)
              </label>
              <input
                type="date"
                name="fecha_estimada"
                value={formData.fecha_estimada}
                onChange={handleChange}
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="incluye_materiales"
              checked={formData.incluye_materiales}
              onChange={handleChange}
              className="w-4 h-4 text-red-600 rounded"
            />
            <span className="text-sm font-medium text-gray-700">
              Mi propuesta incluye materiales e insumos
            </span>
          </label>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Vigencia de la cotización
            </label>
            <select
              name="vigencia_horas"
              value={formData.vigencia_horas}
              onChange={handleChange}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
            >
              <option value="6">6 horas</option>
              <option value="12">12 horas</option>
              <option value="24">24 horas (recomendado)</option>
              <option value="48">48 horas</option>
              <option value="72">72 horas</option>
            </select>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex-1 py-2.5 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || sendQuoteMutation.isPending}
              className="flex-1 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
            >
              <FiCheckCircle className="w-4 h-4" />
              {sendQuoteMutation.isPending ? 'Enviando...' : 'Enviar propuesta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
