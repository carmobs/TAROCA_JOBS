import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { normalizeList } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiAlertCircle, FiInfo, FiUser } from 'react-icons/fi';
import CustomSelect from '../../components/common/CustomSelect';

const DEFAULT_MUNICIPIOS = [
  'Colima', 'Manzanillo', 'Tecomán', 'Villa de Álvarez', 'Comala',
  'Coquimatlán', 'Cuauhtémoc', 'Ixtlahuacán', 'Minatitlán', 'Armería',
];

const DEFAULT_CATEGORIES = [
  { id: 'plomeria', nombre: 'Plomería' },
  { id: 'electricidad', nombre: 'Electricidad' },
  { id: 'carpinteria', nombre: 'Carpintería' },
  { id: 'albañileria', nombre: 'Albañilería' },
  { id: 'pintura', nombre: 'Pintura' },
  { id: 'jardineria', nombre: 'Jardinería' },
  { id: 'limpieza', nombre: 'Limpieza' },
  { id: 'mecanica', nombre: 'Mecánica' },
  { id: 'tecnologia', nombre: 'Tecnología' },
  { id: 'otros', nombre: 'Otros' },
];

export default function CreateJobPage() {
  const { workerId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: worker } = useQuery({
    queryKey: ['worker', workerId],
    queryFn: async () => {
      const response = await api.get(`/perfiles/trabajadores/${workerId}/`);
      return response.data;
    },
    enabled: Boolean(workerId),
  });

  const { data: categoriesData = [] } = useQuery({
    queryKey: ['categorias'],
    queryFn: async () => {
      const response = await api.get('/busqueda/categorias-todas/');
      return normalizeList(response.data);
    },
  });

  const { data: municipiosData = [] } = useQuery({
    queryKey: ['municipios'],
    queryFn: async () => {
      const response = await api.get('/busqueda/municipios/');
      return normalizeList(response.data);
    },
  });

  const categoriasParaMostrar = categoriesData?.length ? categoriesData : DEFAULT_CATEGORIES;
  const municipiosParaMostrar = municipiosData?.length ? municipiosData : DEFAULT_MUNICIPIOS;

  const [formData, setFormData] = useState({
    titulo: '',
    descripcion: '',
    categoria: '',
    municipio: '',
    modalidad: 'domicilio',
    prioridad: 'normal',
    presupuesto_estimado: '',
    fecha_deseada: '',
    fecha_maxima_respuesta: '',
    detalles_adicionales: '',
  });

  // Preseleccionar categoría del trabajador si se accedió desde su perfil
  useEffect(() => {
    if (worker?.categoria && !formData.categoria) {
      setFormData((prev) => ({
        ...prev,
        categoria: worker.categoria,
        municipio: prev.municipio || (Array.isArray(worker.zona_servicio) && worker.zona_servicio[0]) || '',
      }));
    }
  }, [worker, formData.categoria]);

  const createJobMutation = useMutation({
    mutationFn: async (data) => {
      const response = await api.post('/trabajos/trabajos/', data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success('Solicitud creada exitosamente');
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['available-jobs'] });
      navigate(`/mis-solicitudes/${data.id}`);
    },
    onError: (error) => {
      setIsSubmitting(false);
      const data = error.response?.data;
      const firstError =
        data?.detail ||
        (data && typeof data === 'object' ? Object.values(data).flat()[0] : null) ||
        error.message;
      toast.error(`Error al crear solicitud: ${firstError}`);
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <FiAlertCircle className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-red-900 mb-2">Inicia sesión para continuar</h2>
          <p className="text-red-700 text-sm mb-6">Necesitas iniciar sesión para crear una solicitud.</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-6 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700"
          >
            Ir a iniciar sesión
          </button>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().split('T')[0];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.titulo.trim()) {
      toast.error('El título es requerido');
      return;
    }
    if (!formData.descripcion.trim()) {
      toast.error('La descripción es requerida');
      return;
    }
    if (!formData.categoria) {
      toast.error('Selecciona una categoría');
      return;
    }
    if (!formData.municipio) {
      toast.error('Selecciona un municipio');
      return;
    }
    if (formData.fecha_deseada && formData.fecha_deseada < today) {
      toast.error('La fecha deseada no puede ser anterior a hoy');
      return;
    }
    if (formData.fecha_maxima_respuesta && formData.fecha_maxima_respuesta < today) {
      toast.error('La fecha máxima de respuesta no puede ser anterior a hoy');
      return;
    }

    const payload = {
      titulo: formData.titulo.trim(),
      descripcion: formData.descripcion.trim(),
      categoria: formData.categoria,
      municipio: formData.municipio,
      modalidad: formData.modalidad,
      prioridad: formData.prioridad,
      presupuesto_estimado: formData.presupuesto_estimado ? parseFloat(formData.presupuesto_estimado) : null,
      fecha_deseada: formData.fecha_deseada || null,
      fecha_maxima_respuesta: formData.fecha_maxima_respuesta || null,
      detalles_adicionales: formData.detalles_adicionales.trim(),
    };

    setIsSubmitting(true);
    createJobMutation.mutate(payload);
  };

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
          <h1 className="text-3xl font-bold text-gray-900">Crear solicitud de servicio</h1>
          <p className="text-gray-600 text-sm mt-2">
            Tu solicitud será visible para los trabajadores de la categoría seleccionada para que puedan enviarte cotizaciones.
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <FiInfo className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-900">
            <p className="font-semibold">Cómo funciona</p>
            <p className="text-blue-800 mt-1">
              Publicas los detalles del trabajo, recibes propuestas con precio y tiempo estimado, aceptas la que prefieras y coordinas directamente por chat.
            </p>
          </div>
        </div>

        {worker && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 flex items-center gap-3 text-sm text-red-900">
            <FiUser className="w-4 h-4 text-red-600 flex-shrink-0" />
            <p>
              Esta solicitud se preconfiguró para la categoría de <strong>{worker.usuario?.nombre_completo}</strong> y será visible para especialistas en esta área.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Título del servicio *
            </label>
            <input
              type="text"
              name="titulo"
              value={formData.titulo}
              onChange={handleChange}
              placeholder="Ej: Reparación de fuga en tubería de cocina"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
              maxLength={200}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Descripción detallada *
            </label>
            <textarea
              name="descripcion"
              value={formData.descripcion}
              onChange={handleChange}
              placeholder="Describe el problema, ubicación dentro del inmueble y detalles útiles para recibir propuestas precisas."
              rows={4}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              maxLength={2000}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Categoría *</label>
              <CustomSelect
                name="categoria"
                value={formData.categoria}
                onChange={handleChange}
                options={categoriasParaMostrar.map((c) => ({ value: c.id, label: c.nombre }))}
                placeholder="Selecciona una categoría"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Municipio *</label>
              <CustomSelect
                name="municipio"
                value={formData.municipio}
                onChange={handleChange}
                options={municipiosParaMostrar.map((m) => ({ value: m, label: m }))}
                placeholder="Selecciona un municipio"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Modalidad</label>
              <CustomSelect
                name="modalidad"
                value={formData.modalidad}
                onChange={handleChange}
                options={[
                  { value: 'domicilio', label: 'A domicilio' },
                  { value: 'presencial', label: 'Presencial' },
                  { value: 'remoto', label: 'Remoto' },
                ]}
                placeholder="Selecciona una modalidad"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Prioridad</label>
              <CustomSelect
                name="prioridad"
                value={formData.prioridad}
                onChange={handleChange}
                options={[
                  { value: 'normal', label: 'Normal' },
                  { value: 'urgente', label: 'Urgente' },
                  { value: 'programado', label: 'Programado' },
                ]}
                placeholder="Selecciona prioridad"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Presupuesto estimado (MXN, opcional)
              </label>
              <div className="flex items-center">
                <span className="px-3.5 py-2.5 bg-gray-100 text-gray-700 border border-r-0 border-gray-300 rounded-l-lg text-sm font-semibold">
                  $
                </span>
                <input
                  type="number"
                  name="presupuesto_estimado"
                  value={formData.presupuesto_estimado}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  className="flex-1 px-4 py-2.5 border border-gray-300 rounded-r-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Fecha deseada (opcional)
              </label>
              <input
                type="date"
                name="fecha_deseada"
                value={formData.fecha_deseada}
                onChange={handleChange}
                min={today}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Fecha límite para cotizaciones (opcional)
            </label>
            <input
              type="date"
              name="fecha_maxima_respuesta"
              value={formData.fecha_maxima_respuesta}
              onChange={handleChange}
              min={today}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Detalles adicionales (opcional)
            </label>
            <textarea
              name="detalles_adicionales"
              value={formData.detalles_adicionales}
              onChange={handleChange}
              placeholder="Horarios preferidos, materiales disponibles o indicaciones de acceso."
              rows={3}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              maxLength={1000}
            />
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
              disabled={isSubmitting || createJobMutation.isPending}
              className="flex-1 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition disabled:opacity-50 text-sm"
            >
              {isSubmitting || createJobMutation.isPending ? 'Creando solicitud...' : 'Publicar solicitud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
