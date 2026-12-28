import React from 'react';
import { Link } from 'react-router-dom';
import { FaMapMarkerAlt, FaEnvelope } from 'react-icons/fa';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="container-custom py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <h3 className="text-white font-bold text-lg mb-4">Taroca Jobs</h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              Plataforma de conexión entre trabajadores independientes y clientes en el estado de Colima, México.
            </p>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              Navegación
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/search" className="hover:text-white transition">
                  Explorar Servicios
                </Link>
              </li>
              <li>
                <Link to="/solicitar" className="hover:text-white transition">
                  Publicar Solicitud
                </Link>
              </li>
              <li>
                <Link to="/register?role=trabajador" className="hover:text-white transition">
                  Registrarse como Trabajador
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition">
                  Iniciar Sesión
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              Categorías
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/search?categoria=plomeria" className="hover:text-white transition">
                  Plomería
                </Link>
              </li>
              <li>
                <Link to="/search?categoria=electricidad" className="hover:text-white transition">
                  Electricidad
                </Link>
              </li>
              <li>
                <Link to="/search?categoria=carpinteria" className="hover:text-white transition">
                  Carpintería
                </Link>
              </li>
              <li>
                <Link to="/search?categoria=limpieza" className="hover:text-white transition">
                  Limpieza
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm uppercase tracking-wider mb-4">
              Ubicación y Contacto
            </h3>
            <ul className="space-y-3 text-sm text-gray-400">
              <li className="flex items-center space-x-2">
                <FaMapMarkerAlt className="text-red-500 flex-shrink-0" />
                <span>Colima, México</span>
              </li>
              <li className="flex items-center space-x-2">
                <FaEnvelope className="text-red-500 flex-shrink-0" />
                <span>demo@tarocajobs.mx</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-500 gap-2">
          <p>&copy; {currentYear} Taroca Jobs. Proyecto de portafolio técnico.</p>
          <p>Entorno demostrativo con datos ficticios.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
