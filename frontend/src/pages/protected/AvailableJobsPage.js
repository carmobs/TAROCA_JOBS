import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { normalizeList } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  FiBriefcase,
  FiMapPin,
  FiDollarSign,
  FiArrowRight,
  FiAlertCircle,
  FiFilter,
  FiCheckCircle,
} from 'react-icons/fi';
import CustomSelect from '../../components/common/CustomSelect';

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

const DEFAULT_MUNICIPIOS = [
  'Colima', 'Manzanillo', 'Tecomán', 'Villa de Álvarez', 'Comala',
  'Coquimatlán', 'Cuauhtémoc', 'Ixtlahuacán', 'Minatitlán', 'Armería',
];

const DEFAULT_CATEGORIES = Object.entries(CATEGORIA_LABELS).map(([id, nombre]) => ({ id, nombre }));

export default function AvailableJobsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [filters, setFilters] = useState({
    categoria: '',
    municipio: '',
    prioridad: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data: workerProfile, isLoading: loadingProfile } = useQuery({
    queryKey: ['worker-profile', user?.id],
    queryFn: async () => {
      try {
        const response = await api.get('/perfiles/trabajadores/mi_perfil/');
        return response.data || null;
      } catch (error) {
        if (error.response?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(user?.id),
  });

  const workerCategories = useMemo(() => {
    if (Array.isArray(workerProfile?.categorias) && workerProfile.categorias.length) {
      return workerProfile.categorias;
    }
    if (workerProfile?.categoria) {
      return [workerProfile.categoria];
    }
    return [];
  }, [workerProfile]);

  const { data: openJobs = [], isLoading } = useQuery({
    queryKey: ['available-jobs', user?.id],
    queryFn: async () => {
      const response = await api.get('/trabajos/trabajos/solicitudes_abiertas/');
      return normalizeList(response.data);
    },
    enabled: Boolean(workerProfile),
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
  const categoriasFiltradas = workerCategories.length
    ? categoriasParaMostrar.filter((c) => workerCategories.includes(c.id))
    : categoriasParaMostrar;

  const jobsData = useMemo(() => {
    return openJobs.filter((job) => {
      if (filters.categoria && job.categoria !== filters.categoria) return false;
      if (filters.municipio && job.municipio !== filters.municipio) return false;
      if (filters.prioridad && job.prioridad !== filters.prioridad) return false;
      return true;
    });
  }, [openJobs, filters]);

  const hasActiveFilters = Boolean(filters.categoria || filters.municipio || filters.prioridad);
  const clearFilters = () => setFilters({ categoria: '', municipio: '', prioridad: '' });

  const jobsByPriority = useMemo(() => {
    const grouped = { urgente: [], programado: [], normal: [] };
    jobsData.forEach((job) => {
      const priority = job.prioridad || 'normal';
      if (grouped[priority]) grouped[priority].push(job);
      else grouped.normal.push(job);
    });
    return grouped;
  }, [jobsData]);

  if (loadingProfile) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 text-center text-gray-500 text-sm">
        Cargando perfil de trabajador...
      </div>
    );
  }

  if (!workerProfile) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-8 text-center">
          <FiAlertCircle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-amber-900 mb-2">Completa tu perfil profesional</h2>
          <p className="text-amber-800 text-sm mb-6">
            Necesitas crear tu perfil de trabajador para ver y cotizar solicitudes abiertas.
          </p>
          <button
            type="button"
            onClick={() => navigate('/register-worker')}
            className="px-5 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 text-sm"
          >
            Registrarme como trabajador
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Solicitudes disponibles</h1>
          <p className="text-gray-600 text-sm mt-1">
            Solicitudes abiertas que coinciden con tus categorías registradas. Envía una propuesta competitiva para conectar con el cliente.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className={`lg:block ${showFilters ? 'block' : 'hidden'}`}>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-20">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                  <FiFilter className="w-4 h-4" /> Filtros
                </h2>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-red-600 hover:text-red-700 font-semibold"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Categoría</label>
                <CustomSelect
                  name="categoria"
                  value={filters.categoria}
                  onChange={(e) => setFilters((prev) => ({ ...prev, categoria: e.target.value }))}
                  options={[
                    { value: '', label: 'Todas' },
                    ...categoriasFiltradas.map((c) => ({ value: c.id, label: c.nombre })),
                  ]}
                  placeholder="Todas"
                />
              </div>

              <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Municipio</label>
                <CustomSelect
                  name="municipio"
                  value={filters.municipio}
                  onChange={(e) => setFilters((prev) => ({ ...prev, municipio: e.target.value }))}
                  options={[
                    { value: '', label: 'Todos' },
                    ...municipiosParaMostrar.map((m) => ({ value: m, label: m })),
                  ]}
                  placeholder="Todos"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Prioridad</label>
                <CustomSelect
                  name="prioridad"
                  value={filters.prioridad}
                  onChange={(e) => setFilters((prev) => ({ ...prev, prioridad: e.target.value }))}
                  options={[
                    { value: '', label: 'Todas' },
                    { value: 'urgente', label: 'Urgente' },
                    { value: 'programado', label: 'Programado' },
                    { value: 'normal', label: 'Normal' },
                  ]}
                  placeholder="Todas"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className="lg:hidden mb-5 w-full py-2.5 bg-white border border-gray-300 rounded-lg font-semibold text-gray-700 flex items-center justify-center gap-2 text-sm"
            >
              <FiFilter className="w-4 h-4" /> {showFilters ? 'Ocultar' : 'Mostrar'} filtros
            </button>

            {isLoading ? (
              <div className="text-center py-12 text-gray-500 text-sm">Cargando solicitudes...</div>
            ) : jobsData.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <FiBriefcase className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-700 font-semibold">No hay solicitudes disponibles</p>
                <p className="text-gray-500 text-sm mt-1">
                  Intenta ajustar los filtros o vuelve más tarde.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {jobsByPriority.urgente.length > 0 && (
                  <Section title={`Urgentes (${jobsByPriority.urgente.length})`} accent="text-red-600" jobs={jobsByPriority.urgente} />
                )}
                {jobsByPriority.programado.length > 0 && (
                  <Section title={`Programadas (${jobsByPriority.programado.length})`} accent="text-blue-700" jobs={jobsByPriority.programado} />
                )}
                {jobsByPriority.normal.length > 0 && (
                  <Section title={`Normales (${jobsByPriority.normal.length})`} accent="text-gray-700" jobs={jobsByPriority.normal} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, accent, jobs }) {
  return (
    <div>
      <h2 className={`text-base font-bold mb-3 ${accent}`}>{title}</h2>
      <div className="space-y-4">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </div>
  );
}

function JobCard({ job }) {
  const navigate = useNavigate();

  const modalityLabel =
    job.modalidad === 'domicilio'
      ? 'A domicilio'
      : job.modalidad === 'presencial'
      ? 'Presencial'
      : 'Remoto';

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition border-l-4 border-l-red-600">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-gray-900">{job.titulo}</h3>
          <p className="text-sm text-gray-600 mt-1 line-clamp-2">{job.descripcion}</p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase flex-shrink-0 ${
            job.prioridad === 'urgente'
              ? 'bg-red-50 text-red-700'
              : job.prioridad === 'programado'
              ? 'bg-blue-50 text-blue-700'
              : 'bg-gray-100 text-gray-700'
          }`}
        >
          {job.prioridad || 'normal'}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 py-3 border-y border-gray-100 text-xs">
        <div>
          <p className="text-gray-400 uppercase font-semibold">Categoría</p>
          <p className="font-semibold text-gray-900 mt-0.5">
            {CATEGORIA_LABELS[job.categoria] || job.categoria}
          </p>
        </div>
        <div>
          <p className="text-gray-400 uppercase font-semibold">Municipio</p>
          <p className="font-semibold text-gray-900 mt-0.5 flex items-center gap-1">
            <FiMapPin className="w-3.5 h-3.5 text-gray-400" /> {job.municipio}
          </p>
        </div>
        <div>
          <p className="text-gray-400 uppercase font-semibold">Modalidad</p>
          <p className="font-semibold text-gray-900 mt-0.5">{modalityLabel}</p>
        </div>
        <div>
          <p className="text-gray-400 uppercase font-semibold">Presupuesto</p>
          <p className="font-semibold text-gray-900 mt-0.5 flex items-center gap-0.5">
            <FiDollarSign className="w-3.5 h-3.5 text-gray-400" />
            {job.presupuesto_estimado ? `${job.presupuesto_estimado} MXN` : 'A convenir'}
          </p>
        </div>
      </div>

      {job.ya_cotizado ? (
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-50 px-3 py-1.5 rounded-lg">
            <FiCheckCircle className="w-4 h-4" /> Ya enviaste propuesta
          </span>
          <button
            type="button"
            onClick={() => navigate('/mis-propuestas')}
            className="text-xs font-semibold text-red-600 hover:text-red-700"
          >
            Ver mis propuestas
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => navigate(`/enviar-propuesta/${job.id}`)}
          className="w-full py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition flex items-center justify-center gap-2 text-sm"
        >
          <FiArrowRight className="w-4 h-4" /> Enviar propuesta
        </button>
      )}
    </div>
  );
}
