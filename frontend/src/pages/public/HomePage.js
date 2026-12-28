import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import api, { normalizeList } from '../../services/api';
import {
  FiSearch,
  FiTool,
  FiCheckCircle,
  FiMessageSquare,
  FiShield,
  FiBriefcase,
  FiArrowRight,
} from 'react-icons/fi';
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
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchCategory, setSearchCategory] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const showWorkerCta = !user || user.rol !== 'trabajador';

  const { data: categoriesData, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categorias'],
    queryFn: async () => {
      const response = await api.get('/busqueda/categorias-todas/');
      return normalizeList(response.data);
    },
  });

  const { data: municipiosData } = useQuery({
    queryKey: ['municipios'],
    queryFn: async () => {
      const response = await api.get('/busqueda/municipios/');
      return normalizeList(response.data);
    },
  });

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchCategory) params.append('categoria', searchCategory);
    if (searchLocation) params.append('municipio', searchLocation);
    navigate(`/search?${params.toString()}`);
  };

  const categoriasParaMostrar = categoriesData?.length ? categoriesData : DEFAULT_CATEGORIES;
  const municipiosParaMostrar = municipiosData?.length ? municipiosData : DEFAULT_MUNICIPIOS;

  return (
    <div className="bg-white">
      {/* HERO */}
      <section className="bg-gradient-to-b from-gray-50 to-white py-14 md:py-20 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-red-600 bg-red-50 px-3 py-1 rounded-full mb-4">
              Taroca Jobs · Colima, México
            </span>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight">
              Conecta con trabajadores locales de confianza
            </h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Publica lo que necesitas, compara propuestas transparentes y coordina el servicio directamente por mensajería en tiempo real.
            </p>
          </div>

          {/* BUSCADOR */}
          <div className="bg-white rounded-xl shadow-md p-6 max-w-4xl mx-auto border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ¿Qué servicio necesitas?
                </label>
                <CustomSelect
                  name="searchCategory"
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                  options={categoriasParaMostrar.map((c) => ({ value: c.id, label: c.nombre }))}
                  placeholder="Todas las categorías"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Municipio
                </label>
                <CustomSelect
                  name="searchLocation"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  options={municipiosParaMostrar.map((m) => ({ value: m, label: m }))}
                  placeholder="Todos los municipios"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleSearch}
                  className="w-full bg-red-600 text-white font-semibold py-3 rounded-lg hover:bg-red-700 transition flex items-center justify-center gap-2"
                >
                  <FiSearch className="w-4 h-4" /> Buscar profesionales
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORÍAS */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Categorías disponibles</h2>
            <button
              type="button"
              onClick={() => navigate('/search')}
              className="text-sm font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              Ver directorio completo <FiArrowRight className="w-4 h-4" />
            </button>
          </div>

          {categoriesLoading ? (
            <div className="text-center text-gray-500 py-8">Cargando categorías...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {categoriasParaMostrar.slice(0, 7).map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => navigate(`/search?categoria=${cat.id}`)}
                  className="p-6 bg-gray-50 border border-gray-200 rounded-xl hover:border-red-500 hover:bg-red-50/40 transition text-left"
                >
                  <div className="flex items-center justify-center w-10 h-10 bg-white border border-gray-200 rounded-lg mb-3 text-red-600">
                    <FiTool className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-gray-900">{cat.nombre}</h3>
                  <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                    Explorar especialistas <FiArrowRight className="w-3 h-3" />
                  </p>
                </button>
              ))}

              <button
                type="button"
                onClick={() => navigate('/solicitar')}
                className="p-6 bg-red-600 text-white rounded-xl hover:bg-red-700 transition text-left flex flex-col justify-between"
              >
                <div>
                  <FiBriefcase className="w-6 h-6 mb-3 text-red-100" />
                  <h3 className="font-bold text-lg">Publicar solicitud</h3>
                  <p className="text-sm text-red-100 mt-1">Recibe propuestas de varios trabajadores</p>
                </div>
                <span className="text-sm font-semibold mt-4 flex items-center gap-1">
                  Crear solicitud <FiArrowRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CÓMO FUNCIONA */}
      <section className="py-16 bg-gray-50 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-8 text-center">Cómo funciona la plataforma</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-white border border-gray-200 rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mb-4">
                <FiBriefcase className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">1. Publica o busca</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Explora perfiles por categoría y municipio en Colima o publica una solicitud detallada para recibir cotizaciones.
              </p>
            </div>

            <div className="p-6 bg-white border border-gray-200 rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mb-4">
                <FiCheckCircle className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">2. Compara propuestas</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Revisa precios estimados, portafolio de trabajos previos, tiempo de respuesta y reseñas verificadas.
              </p>
            </div>

            <div className="p-6 bg-white border border-gray-200 rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mb-4">
                <FiMessageSquare className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-gray-900 mb-2">3. Coordina por chat</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Acepta la mejor opción y conversa directamente con el trabajador mediante mensajería cifrada en tiempo real.
              </p>
            </div>
          </div>
        </div>
      </section>

      {showWorkerCta && (
        <section className="py-16 bg-white border-t border-gray-100">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 bg-gray-100 px-3 py-1 rounded-full mb-4">
              <FiShield className="w-4 h-4 text-red-600" /> Registro gratuito para profesionales
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">¿Ofreces servicios profesionales?</h2>
            <p className="text-base text-gray-600 mb-8 max-w-2xl mx-auto">
              Crea tu perfil profesional, publica tu portafolio y envía cotizaciones a clientes en tu municipio.
            </p>
            <button
              type="button"
              onClick={() => navigate(user ? '/register-worker' : '/register?role=trabajador')}
              className="px-8 py-3.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition"
            >
              Crear perfil de trabajador
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
