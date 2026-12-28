import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { FiInfo, FiLoader, FiUser, FiBriefcase } from 'react-icons/fi';

const DemoBanner = () => {
  const { isDemoMode, user, demoLogin, serverWaking } = useAuth();
  const [switchingRole, setSwitchingRole] = useState(null);

  if (!isDemoMode && !serverWaking) {
    return null;
  }

  const handleQuickDemo = async (role) => {
    if (switchingRole) return;
    setSwitchingRole(role);
    await demoLogin(role);
    setSwitchingRole(null);
  };

  return (
    <div className="bg-slate-900 text-slate-100 border-b border-slate-800">
      <div className="container-custom py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <FiInfo className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>
            <strong className="text-white">Modo Demo de Portafolio:</strong> Datos ficticios de ejemplo. Cuentas demo protegidas contra borrado o cambio de clave.
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {serverWaking && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/20 text-amber-200 font-medium">
              <FiLoader className="w-3.5 h-3.5 animate-spin" />
              Despertando servidor demo...
            </span>
          )}

          {isDemoMode && (
            <>
              <button
                type="button"
                onClick={() => handleQuickDemo('cliente')}
                disabled={Boolean(switchingRole)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-semibold transition ${
                  user?.email === 'cliente.demo@tarocajobs.mx'
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                } disabled:opacity-50`}
              >
                <FiUser className="w-3.5 h-3.5" />
                {switchingRole === 'cliente' ? 'Despertando servidor demo...' : 'Cliente Demo'}
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemo('trabajador')}
                disabled={Boolean(switchingRole)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-semibold transition ${
                  user?.email === 'trabajador.demo@tarocajobs.mx'
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                } disabled:opacity-50`}
              >
                <FiBriefcase className="w-3.5 h-3.5" />
                {switchingRole === 'trabajador' ? 'Despertando servidor demo...' : 'Trabajador Demo'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default DemoBanner;
