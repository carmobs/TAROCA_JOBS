import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FaEnvelope, FaLock, FaEye, FaEyeSlash } from 'react-icons/fa';
import { FiUser, FiBriefcase, FiLoader } from 'react-icons/fi';

const LoginPage = () => {
  const { login, demoLogin, isDemoMode, serverWaking } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState(null);
  const [slowRequest, setSlowRequest] = useState(false);
  const timerRef = useRef(null);

  const startSlowTimer = () => {
    setSlowRequest(false);
    timerRef.current = setTimeout(() => setSlowRequest(true), 2500);
  };

  const clearSlowTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSlowRequest(false);
  };

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    startSlowTimer();
    await login(formData.email, formData.password);
    clearSlowTimer();
    setLoading(false);
  };

  const handleDemoLogin = async (role) => {
    if (demoLoadingRole || loading) return;
    setDemoLoadingRole(role);
    startSlowTimer();
    await demoLogin(role);
    clearSlowTimer();
    setDemoLoadingRole(null);
  };

  const showWakingNotice = serverWaking || slowRequest;

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center bg-gray-50 py-12 px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Iniciar Sesión</h1>
          <p className="mt-2 text-sm text-gray-600">Accede a tu cuenta de Taroca Jobs</p>
        </div>

        {showWakingNotice && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5">
            <FiLoader className="w-4 h-4 text-amber-700 animate-spin flex-shrink-0" />
            <span>
              <strong>Despertando servidor demo...</strong> Al estar alojado en capa gratuita, el primer acceso puede tardar hasta 30 segundos.
            </span>
          </div>
        )}

        {isDemoMode && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-5">
            <h2 className="text-sm font-bold text-gray-900 mb-1">
              Acceso rápido de demostración (1 clic)
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              Explora la plataforma con datos realistas precargados sin necesidad de crear una cuenta.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('cliente')}
                disabled={Boolean(demoLoadingRole) || loading}
                className="py-2.5 px-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {demoLoadingRole === 'cliente' ? (
                  <FiLoader className="w-4 h-4 animate-spin" />
                ) : (
                  <FiUser className="w-4 h-4" />
                )}
                <span>Cliente Demo</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('trabajador')}
                disabled={Boolean(demoLoadingRole) || loading}
                className="py-2.5 px-3 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {demoLoadingRole === 'trabajador' ? (
                  <FiLoader className="w-4 h-4 animate-spin" />
                ) : (
                  <FiBriefcase className="w-4 h-4" />
                )}
                <span>Trabajador Demo</span>
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Correo Electrónico
              </label>
              <div className="relative">
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="tu@correo.com"
                />
                <FaEnvelope className="absolute left-3.5 top-3.5 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pl-10 pr-10"
                  placeholder="Ingresa tu contraseña"
                />
                <FaLock className="absolute left-3.5 top-3.5 text-gray-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                  aria-label="Mostrar u ocultar contraseña"
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(demoLoadingRole)}
              className="w-full py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition disabled:opacity-50"
            >
              {loading
                ? slowRequest
                  ? 'Despertando servidor demo...'
                  : 'Iniciando sesión...'
                : 'Iniciar Sesión'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              ¿No tienes una cuenta?{' '}
              <Link to="/register" className="text-red-600 hover:text-red-700 font-medium">
                Regístrate aquí
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
