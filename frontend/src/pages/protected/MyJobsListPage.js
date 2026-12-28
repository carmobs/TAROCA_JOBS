import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api, { normalizeList } from '../../services/api';
import { FiBriefcase, FiPlus, FiFilter, FiMapPin } from 'react-icons/fi';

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

const OPEN_STATES = ['abierto', 'abierta', 'activa'];
const ASSIGNED_STATES = ['asignado', 'asignada'];
const CLOSED_STATES = ['cerrada', 'completado', 'cancelado'];

export default function MyJobsListPage() {
  const navigate = useNavigate();
  const [filterStatus, setFilterStatus] = useState('todas');

  const { data: allJobs = [], isLoading } = useQuery({
    queryKey: ['my-jobs'],
    queryFn: async () => {
      const response = await api.get('/trabajos/trabajos/mis_solicitudes/');
      return normalizeList(response.data);
    },
  });

  const stats = useMemo(() => ({
    total: allJobs.length,
    abiertas: allJobs.filter((j) => OPEN_STATES.includes(j.estado)).length,
    asignadas: allJobs.filter((j) => ASSIGNED_STATES.includes(j.estado)).length,
    cerradas: allJobs.filter((j) => CLOSED_STATES.includes(j.estado)).length,
  }), [allJobs]);

  const filteredJobs = useMemo(() => {
    if (filterStatus === 'abierta') return allJobs.filter((j) => OPEN_STATES.includes(j.estado));
    if (filterStatus === 'asignada') return allJobs.filter((j) => ASSIGNED_STATES.includes(j.estado));
    if (filterStatus === 'cerrada') return allJobs.filter((j) => CLOSED_STATES.includes(j.estado));
    return allJobs;
  }, [allJobs, filterStatus]);

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mis Solicitudes</h1>
            <p className="text-gray-600 text-sm mt-1">
              Gestiona tus solicitudes publicadas, compara cotizaciones y marca trabajos completados.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/solicitar')}
            className="px-5 py-2.5 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition flex items-center gap-2 text-sm w-fit"
          >
            <FiPlus className="w-4 h-4" /> Nueva Solicitud
          </button>
        </div>

        {/* ESTADÍSTICAS GLOBALES */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-blue-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Total</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-green-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Abiertas</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.abiertas}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-amber-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Asignadas</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.asignadas}</p>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 border-l-4 border-l-gray-500">
            <p className="text-gray-500 text-xs uppercase font-semibold">Cerradas</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.cerradas}</p>
          </div>
        </div>

        {/* FILTROS */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center gap-2 flex-wrap">
            <FiFilter className="w-4 h-4 text-gray-500 mr-1" />
            {[
              { id: 'todas', label: `Todas (${stats.total})` },
              { id: 'abierta', label: `Abiertas (${stats.abiertas})` },
              { id: 'asignada', label: `Asignadas (${stats.asignadas})` },
              { id: 'cerrada', label: `Cerradas (${stats.cerradas})` },
            ].map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
                  filterStatus === tab.id
                    ? 'bg-red-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* LISTA */}
        {isLoading ? (
          <div className="text-center py-12 text-gray-500 text-sm">Cargando solicitudes...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <FiBriefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-700 font-semibold">No hay solicitudes en esta categoría</p>
            <p className="text-gray-500 text-sm mt-1">
              Crea una solicitud para empezar a recibir propuestas de trabajadores.
            </p>
            <button
              type="button"
              onClick={() => navigate('/solicitar')}
              className="mt-5 px-5 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 text-sm"
            >
              Crear solicitud
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                onClick={() => navigate(`/mis-solicitudes/${job.id}`)}
                className="bg-white rounded-xl shadow-sm hover:shadow-md transition cursor-pointer border border-gray-200 p-6"
              >
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap mb-1.5">
                      <h3 className="text-lg font-bold text-gray-900">{job.titulo}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                          OPEN_STATES.includes(job.estado)
                            ? 'bg-blue-50 text-blue-700'
                            : ASSIGNED_STATES.includes(job.estado)
                            ? 'bg-amber-50 text-amber-700'
                            : job.estado === 'completado'
                            ? 'bg-green-50 text-green-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {job.estado}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2">{job.descripcion}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xl font-bold text-gray-900">
                      {job.presupuesto_estimado ? `$${job.presupuesto_estimado}` : 'A convenir'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 text-xs text-gray-600 pt-4 border-t border-gray-100">
                  <div>
                    <p className="text-gray-400 uppercase font-semibold">Categoría</p>
                    <p className="font-medium text-gray-800 mt-0.5">
                      {CATEGORIA_LABELS[job.categoria] || job.categoria}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-semibold">Municipio</p>
                    <p className="font-medium text-gray-800 mt-0.5 flex items-center gap-1">
                      <FiMapPin className="w-3.5 h-3.5 text-gray-400" /> {job.municipio}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-semibold">Cotizaciones</p>
                    <p className="font-medium text-gray-800 mt-0.5">
                      {job.cotizaciones_count || 0} recibidas
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 uppercase font-semibold">Publicada</p>
                    <p className="font-medium text-gray-800 mt-0.5">
                      {new Date(job.created_at).toLocaleDateString('es-MX')}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
