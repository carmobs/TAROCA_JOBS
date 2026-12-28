import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { FaUser, FaEnvelope, FaLock, FaPhone, FaEye, FaEyeSlash } from 'react-icons/fa';

const RegisterPage = () => {
  const { register, isAuthenticated, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'trabajador' ? 'trabajador' : 'cliente';

  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    email: '',
    telefono: '',
    password: '',
    password_confirm: '',
    rol: initialRole,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'trabajador' || paramRole === 'cliente') {
      setFormData((prev) => ({ ...prev, rol: paramRole }));
    }
  }, [searchParams]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.password_confirm) {
      toast.error('Las contraseñas no coinciden');
      return;
    }

    if (/[0-9]/.test(formData.nombre)) {
      toast.error('El nombre no debe contener números');
      return;
    }
    if (/[0-9]/.test(formData.apellido)) {
      toast.error('El apellido no debe contener números');
      return;
    }
    if (formData.telefono && !/^[0-9+\-\s()]+$/.test(formData.telefono)) {
      toast.error('El teléfono contiene caracteres inválidos');
      return;
    }

    if (formData.rol === 'trabajador') {
      if (isAuthenticated) {
        const roleUpdate = await updateUserProfile({ rol: 'trabajador' });
        if (roleUpdate.success) {
          sessionStorage.setItem('workerRegisterData', JSON.stringify(formData));
          navigate('/register-worker');
        }
        return;
      }

      setLoading(true);
      const result = await register(formData, { skipNavigate: true });
      setLoading(false);
      if (result?.success) {
        sessionStorage.setItem('workerRegisterData', JSON.stringify(formData));
        navigate('/register-worker');
      }
      return;
    }

    setLoading(true);
    await register(formData);
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Crear Cuenta</h1>
          <p className="mt-2 text-gray-600">Únete a la comunidad de Taroca Jobs</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tipo de Cuenta
              </label>
              <div className="grid grid-cols-2 gap-4">
                <label
                  className={`flex items-center justify-center p-4 border-2 rounded-lg cursor-pointer transition ${
                    formData.rol === 'cliente'
                      ? 'border-red-600 bg-red-50/40'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="rol"
                    value="cliente"
                    checked={formData.rol === 'cliente'}
                    onChange={handleChange}
                    className="mr-2"
                  />
                  <span className="font-medium text-sm">Busco Servicios</span>
                </label>
                <label
                  className={`flex items-center justify-center p-4 border-2 rounded-lg cursor-pointer transition ${
                    formData.rol === 'trabajador'
                      ? 'border-red-600 bg-red-50/40'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="rol"
                    value="trabajador"
                    checked={formData.rol === 'trabajador'}
                    onChange={handleChange}
                    className="mr-2"
                  />
                  <span className="font-medium text-sm">Ofrezco Servicios</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nombre</label>
                <div className="relative">
                  <input
                    type="text"
                    name="nombre"
                    required
                    value={formData.nombre}
                    onChange={handleChange}
                    className="input-field pl-10"
                    placeholder="Juan"
                  />
                  <FaUser className="absolute left-3.5 top-3.5 text-gray-400" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Apellido</label>
                <div className="relative">
                  <input
                    type="text"
                    name="apellido"
                    required
                    value={formData.apellido}
                    onChange={handleChange}
                    className="input-field pl-10"
                    placeholder="Pérez"
                  />
                  <FaUser className="absolute left-3.5 top-3.5 text-gray-400" />
                </div>
              </div>
            </div>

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
                Teléfono (opcional)
              </label>
              <div className="relative">
                <input
                  type="tel"
                  name="telefono"
                  value={formData.telefono}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="312 123 4567"
                />
                <FaPhone className="absolute left-3.5 top-3.5 text-gray-400" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Contraseña</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  minLength="8"
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pl-10 pr-10"
                  placeholder="Mínimo 8 caracteres"
                />
                <FaLock className="absolute left-3.5 top-3.5 text-gray-400" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Confirmar Contraseña
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password_confirm"
                  required
                  minLength="8"
                  value={formData.password_confirm}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="Repite tu contraseña"
                />
                <FaLock className="absolute left-3.5 top-3.5 text-gray-400" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition disabled:opacity-50"
            >
              {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              ¿Ya tienes una cuenta?{' '}
              <Link to="/login" className="text-red-600 hover:text-red-700 font-medium">
                Inicia sesión aquí
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
