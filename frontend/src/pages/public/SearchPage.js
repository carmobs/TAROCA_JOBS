import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { buildMediaUrl, normalizeList } from '../../services/api';
import {
  FiSearch,
  FiStar,
  FiMapPin,
  FiFilter,
  FiX,
  FiUser,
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

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    categoria: searchParams.get('categoria') || '',
    municipios: searchParams.get('municipio') ? [searchParams.get('municipio')] : [],
    min_calificacion: searchParams.get('min_calificacion') || '',
  });
  const [searchText, setSearchText] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get('q') || '');
  const [showFilters, setShowFilters] = useState(false);

  // Sincronizar si cambian los query params (por ejemplo desde la barra del Navbar)
  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    const catParam = searchParams.get('categoria') || '';
    const munParam = searchParams.get('municipio') || '';
    setSearchText(qParam);
    setDebouncedQuery(qParam);
    setFilters((prev) => ({
      ...prev,
      categoria: catParam || prev.categoria,
      municipios: munParam ? [munParam] : prev.municipios,
    }));
  }, [searchParams]);

  // Debounce para búsqueda por texto al backend
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchText]);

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

  const { data: workersData = [], isLoading } = useQuery({
    queryKey: [
      'trabajadores',
      debouncedQuery,
      filters.categoria,
      filters.municipios.join(','),
      filters.min_calificacion,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedQuery) params.append('q', debouncedQuery);
      if (filters.categoria) params.append('categoria', filters.categoria);
      if (filters.municipios.length) params.append('municipios', filters.municipios.join(','));
      if (filters.min_calificacion) params.append('calificacion_min', filters.min_calificacion);

      const response = await api.get(`/busqueda/trabajadores/?${params.toString()}`);
      return normalizeList(response.data);
    },
  });

  const activeFilterCount =
    (filters.categoria ? 1 : 0) +
    (filters.municipios.length > 0 ? 1 : 0) +
    (filters.min_calificacion ? 1 : 0);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({ categoria: '', municipios: [], min_calificacion: '' });
    setSearchText('');
    setDebouncedQuery('');
    navigate('/search', { replace: true });
  };

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-red-600 hover:text-red-700 font-medium text-sm mb-3 inline-flex items-center gap-1"
          >
            Volver al inicio
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Directorio de trabajadores</h1>
          <p className="text-gray-600 mt-1 text-sm">
            {workersData.length} {workersData.length === 1 ? 'profesional encontrado' : 'profesionales encontrados'}
          </p>

          <div className="mt-5 relative">
            <FiSearch className="absolute left-4 top-3.5 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Buscar por nombre, oficio, especialidad o ubicación..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-12 pr-10 py-3 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-4 top-3.5 text-gray-400 hover:text-gray-600"
                aria-label="Limpiar búsqueda"
              >
                <FiX className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* FILTROS */}
          <div className={`lg:block ${showFilters ? 'block' : 'hidden'}`}>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sticky top-20">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                  <FiFilter className="w-4 h-4" /> Filtros
                  {activeFilterCount > 0 && (
                    <span className="bg-red-600 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </h2>
                {(activeFilterCount > 0 || searchText) && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-red-600 hover:text-red-700 font-semibold"
                  >
                    Limpiar todo
                  </button>
                )}
              </div>

              <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Categoría</label>
                <CustomSelect
                  name="categoria"
                  value={filters.categoria}
                  onChange={(e) => handleFilterChange('categoria', e.target.value)}
                  options={[
                    { value: '', label: 'Todas' },
                    ...categoriasParaMostrar.map((c) => ({ value: c.id, label: c.nombre })),
                  ]}
                  placeholder="Todas"
                />
              </div>

              <div className="mb-5">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Municipio</label>
                <CustomSelect
                  name="municipios"
                  value={filters.municipios}
                  onChange={(e) => handleFilterChange('municipios', e.target.value)}
                  multiple
                  options={[
                    { value: '', label: 'Todos' },
                    ...municipiosParaMostrar.map((m) => ({ value: m, label: m })),
                  ]}
                  placeholder="Todos los municipios"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Calificación mínima
                </label>
                <CustomSelect
                  name="min_calificacion"
                  value={filters.min_calificacion}
                  onChange={(e) => handleFilterChange('min_calificacion', e.target.value)}
                  options={[
                    { value: '', label: 'Cualquiera' },
                    { value: '3', label: '3.0 o más' },
                    { value: '4', label: '4.0 o más' },
                    { value: '4.5', label: '4.5 o más' },
                  ]}
                  placeholder="Cualquiera"
                />
              </div>
            </div>
          </div>

          {/* RESULTADOS */}
          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className="lg:hidden mb-6 w-full py-3 bg-white border border-gray-300 rounded-lg font-semibold text-gray-700 flex items-center justify-center gap-2 text-sm"
            >
              <FiFilter className="w-4 h-4" /> {showFilters ? 'Ocultar' : 'Mostrar'} Filtros
            </button>

            {isLoading ? (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500 text-sm">
                Cargando profesionales...
              </div>
            ) : workersData.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <FiSearch className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-700 font-semibold">No se encontraron trabajadores</p>
                <p className="text-gray-500 text-sm mt-1">
                  Intenta ajustar los filtros o limpiar la búsqueda.
                </p>
                {(searchText || activeFilterCount > 0) && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {workersData.map((worker) => {
                  const categories =
                    Array.isArray(worker.categorias) && worker.categorias.length > 0
                      ? worker.categorias
                      : worker.categoria
                      ? [worker.categoria]
                      : [];
                  const rating = Number(worker.calificacion_promedio || 0);

                  return (
                    <div
                      key={worker.id}
                      className="bg-white rounded-xl shadow-sm hover:shadow-md transition border border-gray-200 overflow-hidden flex flex-col"
                    >
                      <div className="h-32 bg-gradient-to-br from-gray-100 to-gray-200 relative overflow-hidden">
                        {worker.foto_portada ? (
                          <img
                            src={buildMediaUrl(worker.foto_portada)}
                            alt={`Portada de ${worker.nombre}`}
                            className="w-full h-full object-cover"
                          />
                        ) : worker.foto_perfil ? (
                          <img
                            src={buildMediaUrl(worker.foto_perfil)}
                            alt={worker.nombre}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400">
                            <FiUser className="w-10 h-10" />
                          </div>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 truncate">{worker.nombre}</h3>
                            <p className="text-xs text-gray-600 mt-0.5 truncate">
                              {worker.titulo_profesional || CATEGORIA_LABELS[worker.categoria] || 'Profesional'}
                            </p>
                          </div>
                          {worker.verificado && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 text-xs font-medium rounded-full flex-shrink-0">
                              <FiCheckCircle className="w-3 h-3" /> Verificado
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 mb-2 text-sm">
                          <FiStar className="w-4 h-4 text-amber-400 fill-amber-400" />
                          <span className="font-semibold text-gray-900">
                            {rating > 0 ? rating.toFixed(1) : 'Nuevo'}
                          </span>
                          <span className="text-xs text-gray-500">
                            ({worker.total_resenas || 0} reseñas)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-gray-600 mb-3">
                          <FiMapPin className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                          <span className="truncate">{worker.ubicacion || 'Colima, México'}</span>
                        </div>

                        {worker.descripcion && (
                          <p className="text-xs text-gray-600 line-clamp-2 mb-3">{worker.descripcion}</p>
                        )}

                        <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
                          {categories.slice(0, 3).map((cat, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs rounded-full"
                            >
                              {CATEGORIA_LABELS[cat] || cat}
                            </span>
                          ))}
                        </div>

                        <div className="flex gap-2 pt-3 border-t border-gray-100">
                          <button
                            type="button"
                            onClick={() => navigate(`/perfil/${worker.id}`)}
                            className="flex-1 py-2 bg-gray-100 text-gray-900 font-semibold rounded-lg hover:bg-gray-200 transition text-sm"
                          >
                            Ver perfil
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/solicitar/${worker.id}`)}
                            className="flex-1 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition text-sm"
                          >
                            Solicitar
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
