"""
Comando idempotente para poblar datos realistas de demostración (Taroca Jobs - Colima).
Usa imágenes estáticas en backend/static/demo/ servidas vía /media/demo/ para
evitar pérdida de archivos en discos efímeros (Render capa gratuita).
"""
from datetime import timedelta
from decimal import Decimal
from decouple import config
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.usuarios.models import Usuario
from apps.perfiles.models import PerfilTrabajador, Portafolio
from apps.trabajos.models import Trabajo, Cotizacion
from apps.resenas.models import Resena
from apps.chat.models import Conversacion, Mensaje
from apps.notificaciones.models import Notificacion


class Command(BaseCommand):
    help = 'Crea o actualiza datos realistas e idempotentes para la demo de portafolio.'

    def handle(self, *args, **options):
        demo_password = config('DEMO_DEFAULT_PASSWORD', default='DemoTaroca2026!')

        # 1. Cliente Demo
        cliente_demo, created = Usuario.objects.get_or_create(
            email='cliente.demo@tarocajobs.mx',
            defaults={
                'nombre': 'Sofía',
                'apellido': 'Navarro',
                'telefono': '312 145 8820',
                'rol': 'cliente',
                'is_verificado': True,
                'is_active': True,
            },
        )
        if created:
            cliente_demo.set_password(demo_password)
        cliente_demo.foto_perfil.name = 'demo/avatar_cliente.png'
        cliente_demo.save()

        # Cliente secundario para reseñas variadas
        cliente_2, created_c2 = Usuario.objects.get_or_create(
            email='roberto.cliente@tarocajobs.mx',
            defaults={
                'nombre': 'Roberto',
                'apellido': 'Salazar',
                'telefono': '312 209 3411',
                'rol': 'cliente',
                'is_verificado': True,
                'is_active': True,
            },
        )
        if created_c2:
            cliente_2.set_password(demo_password)
            cliente_2.save()

        # 2. Trabajadores realistas en Colima (el primero es el Trabajador Demo)
        workers_spec = [
            {
                'email': 'trabajador.demo@tarocajobs.mx',
                'nombre': 'Carlos',
                'apellido': 'Mendoza',
                'telefono': '312 310 4412',
                'avatar': 'demo/avatar_plomero.png',
                'cover': 'demo/cover_plomeria.png',
                'titulo_profesional': 'Especialista en Plomería y Sistemas Hidráulicos',
                'categoria': 'plomeria',
                'categorias': ['plomeria', 'electricidad'],
                'especialidades': ['Detección de fugas', 'Calentadores solares', 'Hidroneumáticos', 'Instalación de sanitarios'],
                'experiencia_anos': 9,
                'descripcion': 'Técnico en plomería residencial y comercial en Colima y Villa de Álvarez. Atención el mismo día en fugas, bombas presurizadoras y calentadores solares con garantía por escrito.',
                'modalidades_servicio': ['domicilio', 'presencial'],
                'tiempo_respuesta_horas': 2,
                'certificaciones': ['Instalación de calentadores solares', 'Seguridad en trabajos residenciales'],
                'idiomas': ['Español'],
                'herramientas': ['Termofusora', 'Detector acústico de fugas', 'Manómetro', 'Juego de llaves hidráulicas'],
                'ubicacion': 'Col. Jardines Vista Hermosa, Colima',
                'zona_servicio': ['Colima', 'Villa de Álvarez', 'Comala'],
                'tarifa_hora': Decimal('320.00'),
                'tarifa_minima': Decimal('450.00'),
                'total_trabajos': 42,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Lunes a sábado, 8:00 a 19:00'},
                'portafolio': [
                    {
                        'titulo': 'Instalación de calentador solar 150L',
                        'descripcion': 'Montaje completo con válvula mezcladora termostática y tubería termofusionada en vivienda de 2 plantas.',
                        'archivo': 'demo/portfolio_boiler.png',
                    },
                    {
                        'titulo': 'Renovación de centro de carga residencial',
                        'descripcion': 'Balanceo de fases y reemplazo de pastillas termomagnéticas en cocina y área de lavado.',
                        'archivo': 'demo/portfolio_tablero.png',
                    },
                ],
            },
            {
                'email': 'laura.electricidad@tarocajobs.mx',
                'nombre': 'Laura',
                'apellido': 'Ríos',
                'telefono': '312 554 1190',
                'avatar': 'demo/avatar_electricista.png',
                'cover': 'demo/cover_plomeria.png',
                'titulo_profesional': 'Electricista Residencial y Comercial Certificada',
                'categoria': 'electricidad',
                'categorias': ['electricidad'],
                'especialidades': ['Centros de carga', 'Cortocircuitos', 'Iluminación LED', 'Tierras físicas'],
                'experiencia_anos': 7,
                'descripcion': 'Ingeniera eléctrica enfocada en instalaciones seguras bajo NOM-001-SEDE. Diagnóstico de fallas, preparación 220V para aires acondicionados y modernización de tableros.',
                'modalidades_servicio': ['domicilio', 'presencial'],
                'tiempo_respuesta_horas': 3,
                'certificaciones': ['NOM-001-SEDE', 'DC-3 Riesgo Eléctrico'],
                'idiomas': ['Español', 'Inglés'],
                'herramientas': ['Multímetro Fluke', 'Pinza amperimétrica', 'Cámara térmica'],
                'ubicacion': 'Villa de Álvarez, Colima',
                'zona_servicio': ['Villa de Álvarez', 'Colima', 'Cuauhtémoc'],
                'tarifa_hora': Decimal('350.00'),
                'tarifa_minima': Decimal('500.00'),
                'total_trabajos': 36,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Lunes a viernes, 9:00 a 18:30'},
                'portafolio': [
                    {
                        'titulo': 'Tablero principal 220V y protecciones',
                        'descripcion': 'Instalación de tablero de 12 circuitos con protección diferencial GFCI para cocina y baño.',
                        'archivo': 'demo/portfolio_tablero.png',
                    },
                ],
            },
            {
                'email': 'javier.carpinteria@tarocajobs.mx',
                'nombre': 'Javier',
                'apellido': 'Hernández',
                'telefono': '312 602 7781',
                'avatar': 'demo/avatar_carpintero.png',
                'cover': 'demo/cover_carpinteria.png',
                'titulo_profesional': 'Maestro Carpintero en Parota y Maderas Finas',
                'categoria': 'carpinteria',
                'categorias': ['carpinteria'],
                'especialidades': ['Puertas de parota', 'Cocinas integrales', 'Clósets a medida', 'Restauración'],
                'experiencia_anos': 12,
                'descripcion': 'Taller propio en Comala. Fabricación y restauración de puertas, muebles de baño y cocinas integrales con herrajes de cierre suave.',
                'modalidades_servicio': ['domicilio', 'presencial'],
                'tiempo_respuesta_horas': 6,
                'certificaciones': ['Ebanistería y acabados en poliuretano'],
                'idiomas': ['Español'],
                'herramientas': ['Sierra de banco', 'Router', 'Pistola HVLP', 'Nivel láser'],
                'ubicacion': 'Comala, Colima',
                'zona_servicio': ['Comala', 'Colima', 'Villa de Álvarez'],
                'tarifa_hora': Decimal('380.00'),
                'tarifa_minima': Decimal('700.00'),
                'total_trabajos': 58,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Lunes a sábado, 8:30 a 18:00'},
                'portafolio': [
                    {
                        'titulo': 'Restauración de puerta principal de parota',
                        'descripcion': 'Lijado profundo, resanado y aplicación de 3 manos de barniz marino con protección UV.',
                        'archivo': 'demo/portfolio_puerta.png',
                    },
                ],
            },
            {
                'email': 'elena.pintura@tarocajobs.mx',
                'nombre': 'Elena',
                'apellido': 'Vargas',
                'telefono': '314 112 9045',
                'avatar': 'demo/avatar_pintora.png',
                'cover': 'demo/cover_servicios.png',
                'titulo_profesional': 'Pintura Arquitectónica e Impermeabilización',
                'categoria': 'pintura',
                'categorias': ['pintura', 'albañileria'],
                'especialidades': ['Impermeabilización elastomérica', 'Resane de humedad', 'Fachadas', 'Interiores'],
                'experiencia_anos': 6,
                'descripcion': 'Acabados limpios en interiores y exteriores. Protección de mobiliario, sellado de grietas y tratamientos antihumedad ideales para clima cálido y costero.',
                'modalidades_servicio': ['domicilio'],
                'tiempo_respuesta_horas': 4,
                'certificaciones': ['Aplicación de sistemas impermeables'],
                'idiomas': ['Español'],
                'herramientas': ['Equipo Airless', 'Andamios', 'Hidrolavadora'],
                'ubicacion': 'Salagua, Manzanillo',
                'zona_servicio': ['Manzanillo', 'Armería', 'Tecomán'],
                'tarifa_hora': Decimal('280.00'),
                'tarifa_minima': Decimal('600.00'),
                'total_trabajos': 29,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': False,
                'horario_disponibilidad': {'resumen': 'Lunes a sábado, 7:30 a 16:30'},
                'portafolio': [
                    {
                        'titulo': 'Impermeabilización y fachada residencial',
                        'descripcion': 'Sellado de losa 110 m2 con membrana reforzada y pintura acrílica exterior.',
                        'archivo': 'demo/portfolio_pintura.png',
                    },
                ],
            },
            {
                'email': 'ricardo.jardineria@tarocajobs.mx',
                'nombre': 'Ricardo',
                'apellido': 'Sánchez',
                'telefono': '312 198 6320',
                'avatar': 'demo/avatar_jardinero.png',
                'cover': 'demo/cover_servicios.png',
                'titulo_profesional': 'Diseño y Mantenimiento de Jardines',
                'categoria': 'jardineria',
                'categorias': ['jardineria'],
                'especialidades': ['Poda de árboles', 'Sistemas de riego', 'Pasto en rollo', 'Fumigación orgánica'],
                'experiencia_anos': 5,
                'descripcion': 'Mantenimiento residencial y de áreas comunes en fraccionamientos de Colima. Limpieza completa de residuos vegetales incluida.',
                'modalidades_servicio': ['domicilio'],
                'tiempo_respuesta_horas': 4,
                'certificaciones': [],
                'idiomas': ['Español'],
                'herramientas': ['Podadora de gasolina', 'Desbrozadora', 'Sopladora', 'Motosierra de altura'],
                'ubicacion': 'Col. Esmeralda Norte, Colima',
                'zona_servicio': ['Colima', 'Villa de Álvarez', 'Coquimatlán'],
                'tarifa_hora': Decimal('240.00'),
                'tarifa_minima': Decimal('380.00'),
                'total_trabajos': 31,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Martes a domingo, 7:00 a 15:00'},
                'portafolio': [],
            },
            {
                'email': 'martha.limpieza@tarocajobs.mx',
                'nombre': 'Martha',
                'apellido': 'Castillo',
                'telefono': '312 401 2258',
                'avatar': 'demo/avatar_limpieza.png',
                'cover': 'demo/cover_servicios.png',
                'titulo_profesional': 'Limpieza Profunda Residencial y Post-Obra',
                'categoria': 'limpieza',
                'categorias': ['limpieza'],
                'especialidades': ['Limpieza post-obra', 'Lavado de salas', 'Desinfección de cocinas', 'Oficinas'],
                'experiencia_anos': 8,
                'descripcion': 'Servicio puntual y detallado con productos biodegradables. Atención por evento único o plan semanal para hogares y consultorios.',
                'modalidades_servicio': ['domicilio', 'presencial'],
                'tiempo_respuesta_horas': 3,
                'certificaciones': ['Manejo seguro de sanitizantes'],
                'idiomas': ['Español'],
                'herramientas': ['Aspiradora industrial húmedo/seco', 'Limpiador a vapor'],
                'ubicacion': 'Col. Lomas de Circunvalación, Colima',
                'zona_servicio': ['Colima', 'Villa de Álvarez'],
                'tarifa_hora': Decimal('220.00'),
                'tarifa_minima': Decimal('400.00'),
                'total_trabajos': 64,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Lunes a sábado, 8:00 a 17:00'},
                'portafolio': [],
            },
            {
                'email': 'diego.tecnologia@tarocajobs.mx',
                'nombre': 'Diego',
                'apellido': 'Gutiérrez',
                'telefono': '312 778 5109',
                'avatar': 'demo/avatar_tecnologia.png',
                'cover': 'demo/cover_servicios.png',
                'titulo_profesional': 'Soporte Técnico, Redes Wi-Fi y Cámaras CCTV',
                'categoria': 'tecnologia',
                'categorias': ['tecnologia', 'electricidad'],
                'especialidades': ['Redes Wi-Fi Mesh', 'Cámaras de seguridad', 'Mantenimiento PC/Mac', 'Cableado estructurado'],
                'experiencia_anos': 6,
                'descripcion': 'Soluciones de conectividad para hogar y pequeñas empresas. Configuración de cámaras con acceso móvil, respaldo de datos y optimización de equipos.',
                'modalidades_servicio': ['domicilio', 'remoto'],
                'tiempo_respuesta_horas': 2,
                'certificaciones': ['Redes MikroTik', 'Instalación CCTV Hikvision'],
                'idiomas': ['Español', 'Inglés'],
                'herramientas': ['Probador de red', 'Ponchadora RJ45', 'Kit diagnóstico'],
                'ubicacion': 'Colima Centro',
                'zona_servicio': ['Colima', 'Villa de Álvarez', 'Manzanillo'],
                'tarifa_hora': Decimal('360.00'),
                'tarifa_minima': Decimal('450.00'),
                'total_trabajos': 27,
                'disponible': True,
                'identidad_verificada': True,
                'domicilio_verificado': True,
                'horario_disponibilidad': {'resumen': 'Lunes a sábado, 9:00 a 20:00'},
                'portafolio': [],
            },
        ]

        perfiles_by_email = {}
        for spec in workers_spec:
            u, u_created = Usuario.objects.get_or_create(
                email=spec['email'],
                defaults={
                    'nombre': spec['nombre'],
                    'apellido': spec['apellido'],
                    'telefono': spec['telefono'],
                    'rol': 'trabajador',
                    'is_verificado': True,
                    'is_active': True,
                },
            )
            if u_created:
                u.set_password(demo_password)
            u.foto_perfil.name = spec['avatar']
            u.save()

            perfil, _ = PerfilTrabajador.objects.update_or_create(
                usuario=u,
                defaults={
                    'titulo_profesional': spec['titulo_profesional'],
                    'categoria': spec['categoria'],
                    'categorias': spec['categorias'],
                    'especialidades': spec['especialidades'],
                    'experiencia_anos': spec['experiencia_anos'],
                    'descripcion': spec['descripcion'],
                    'modalidades_servicio': spec['modalidades_servicio'],
                    'tiempo_respuesta_horas': spec['tiempo_respuesta_horas'],
                    'certificaciones': spec['certificaciones'],
                    'idiomas': spec['idiomas'],
                    'herramientas': spec['herramientas'],
                    'ubicacion': spec['ubicacion'],
                    'zona_servicio': spec['zona_servicio'],
                    'tarifa_hora': spec['tarifa_hora'],
                    'tarifa_minima': spec['tarifa_minima'],
                    'total_trabajos': spec['total_trabajos'],
                    'disponible': spec['disponible'],
                    'identidad_verificada': spec['identidad_verificada'],
                    'domicilio_verificado': spec['domicilio_verificado'],
                    'horario_disponibilidad': spec['horario_disponibilidad'],
                },
            )
            perfil.foto_perfil.name = spec['avatar']
            perfil.foto_portada.name = spec['cover']
            perfil.save(update_fields=['foto_perfil', 'foto_portada'])

            for idx, item in enumerate(spec['portafolio']):
                p_item, _ = Portafolio.objects.get_or_create(
                    perfil=perfil,
                    titulo=item['titulo'],
                    defaults={
                        'descripcion': item['descripcion'],
                        'tipo_media': 'imagen',
                        'orden': idx,
                    },
                )
                p_item.archivo.name = item['archivo']
                p_item.save(update_fields=['archivo'])

            perfiles_by_email[spec['email']] = perfil

        perfil_demo = perfiles_by_email['trabajador.demo@tarocajobs.mx']
        perfil_laura = perfiles_by_email['laura.electricidad@tarocajobs.mx']
        perfil_javier = perfiles_by_email['javier.carpinteria@tarocajobs.mx']
        perfil_elena = perfiles_by_email['elena.pintura@tarocajobs.mx']
        perfil_diego = perfiles_by_email['diego.tecnologia@tarocajobs.mx']

        today = timezone.localdate()

        # 3. Solicitudes de trabajo realistas en los 3 estados clave
        trabajo_abierto_plomeria, _ = Trabajo.objects.get_or_create(
            cliente=cliente_demo,
            titulo='Reparación de fuga en calentador solar',
            defaults={
                'descripcion': 'Desde ayer gotea en la unión del tubo de agua caliente en la azotea. Necesito diagnóstico y cambio de conector con materiales incluidos.',
                'categoria': 'plomeria',
                'municipio': 'Colima',
                'modalidad': 'domicilio',
                'prioridad': 'urgente',
                'presupuesto_estimado': Decimal('900.00'),
                'fecha_deseada': today + timedelta(days=1),
                'detalles_adicionales': 'Casa de dos pisos con acceso fácil por escalera marina.',
                'estado': 'abierto',
            },
        )

        trabajo_abierto_elec, _ = Trabajo.objects.get_or_create(
            cliente=cliente_demo,
            titulo='Instalación de centro de carga y contactos en cocina',
            defaults={
                'descripcion': 'Se requiere separar el circuito del horno microondas y refrigerador e instalar 3 contactos polarizados con tierra física.',
                'categoria': 'electricidad',
                'municipio': 'Villa de Álvarez',
                'modalidad': 'domicilio',
                'prioridad': 'programado',
                'presupuesto_estimado': Decimal('1800.00'),
                'fecha_deseada': today + timedelta(days=3),
                'detalles_adicionales': 'Preferencia de horario por la mañana.',
                'estado': 'abierto',
            },
        )

        trabajo_asignado, _ = Trabajo.objects.get_or_create(
            cliente=cliente_demo,
            titulo='Cambio de mezcladora y revisión de presión en baño principal',
            defaults={
                'descripcion': 'Reemplazo de mezcladora de regadera y verificación de válvula check del tinaco.',
                'categoria': 'plomeria',
                'municipio': 'Colima',
                'modalidad': 'domicilio',
                'prioridad': 'normal',
                'presupuesto_estimado': Decimal('850.00'),
                'fecha_deseada': today + timedelta(days=2),
                'trabajador': perfil_demo,
                'estado': 'asignado',
            },
        )

        trabajo_completado, _ = Trabajo.objects.get_or_create(
            cliente=cliente_demo,
            titulo='Restauración de puerta principal de parota',
            defaults={
                'descripcion': 'Lijado general, ajuste de bisagras y aplicación de barniz protector contra sol y lluvia.',
                'categoria': 'carpinteria',
                'municipio': 'Comala',
                'modalidad': 'domicilio',
                'prioridad': 'programado',
                'presupuesto_estimado': Decimal('2600.00'),
                'trabajador': perfil_javier,
                'estado': 'completado',
            },
        )

        # Solicitud extra de otro cliente en plomería para que el Trabajador Demo tenga otra oportunidad abierta
        Trabajo.objects.get_or_create(
            cliente=cliente_2,
            titulo='Instalación de bomba presurizadora silenciosa',
            defaults={
                'descripcion': 'Ya cuento con la bomba de 1/2 HP, requiero instalación hidráulica y conexión eléctrica segura en azotea.',
                'categoria': 'plomeria',
                'municipio': 'Villa de Álvarez',
                'modalidad': 'domicilio',
                'prioridad': 'normal',
                'presupuesto_estimado': Decimal('1200.00'),
                'fecha_deseada': today + timedelta(days=4),
                'estado': 'abierto',
            },
        )

        # 4. Cotizaciones realistas
        Cotizacion.objects.get_or_create(
            trabajo=trabajo_abierto_elec,
            trabajador=perfil_laura,
            defaults={
                'precio': Decimal('1650.00'),
                'descripcion': 'Incluye pastillas termomagnéticas Square D, cable calibre 12 THW-LS y pruebas de tierra física. Garantía de 6 meses.',
                'fecha_estimada': today + timedelta(days=3),
                'tiempo_estimado_horas': 4,
                'vigencia_horas': 48,
                'incluye_materiales': True,
                'estado': 'pendiente',
            },
        )
        Cotizacion.objects.get_or_create(
            trabajo=trabajo_abierto_elec,
            trabajador=perfil_demo,
            defaults={
                'precio': Decimal('1500.00'),
                'descripcion': 'Separación de circuitos e instalación de 3 contactos dúplex polarizados. Mano de obra y material básico incluidos.',
                'fecha_estimada': today + timedelta(days=2),
                'tiempo_estimado_horas': 5,
                'vigencia_horas': 24,
                'incluye_materiales': True,
                'estado': 'pendiente',
            },
        )
        Cotizacion.objects.get_or_create(
            trabajo=trabajo_asignado,
            trabajador=perfil_demo,
            defaults={
                'precio': Decimal('780.00'),
                'descripcion': 'Cambio completo de mezcladora, sellado con teflón de alta densidad y revisión de presión general.',
                'fecha_estimada': today + timedelta(days=1),
                'tiempo_estimado_horas': 2,
                'vigencia_horas': 24,
                'incluye_materiales': False,
                'estado': 'aceptada',
            },
        )
        Cotizacion.objects.get_or_create(
            trabajo=trabajo_completado,
            trabajador=perfil_javier,
            defaults={
                'precio': Decimal('2500.00'),
                'descripcion': 'Restauración completa de puerta de parota con 3 manos de poliuretano marino.',
                'tiempo_estimado_horas': 8,
                'vigencia_horas': 48,
                'incluye_materiales': True,
                'estado': 'aceptada',
            },
        )

        # 5. Reseñas realistas
        resenas_seed = [
            (
                cliente_2,
                perfil_demo,
                5,
                'Excelente diagnóstico y puntualidad',
                'Resolvió una fuga oculta en menos de dos horas sin romper de más y dejó todo limpio.',
                True,
                'Muchas gracias Roberto, quedo a la orden para futuros mantenimientos.',
            ),
            (
                cliente_demo,
                perfil_javier,
                5,
                'Puerta como nueva',
                'El acabado en barniz marino quedó impecable y cumplió exactamente con el tiempo acordado.',
                True,
                'Gracias Sofía por la confianza.',
            ),
            (
                cliente_2,
                perfil_laura,
                5,
                'Trabajo eléctrico muy ordenado',
                'Etiquetó cada circuito del centro de carga y explicó claramente el mantenimiento preventivo.',
                True,
                '',
            ),
            (
                cliente_2,
                perfil_elena,
                4,
                'Buen acabado en impermeabilización',
                'Muy cuidadosa al proteger ventanas y pisos; terminó en el tiempo estimado.',
                False,
                '',
            ),
            (
                cliente_demo,
                perfil_diego,
                5,
                'Wi-Fi estable en toda la casa',
                'Instaló nodos mesh y dejó las cámaras configuradas en el celular sin problemas.',
                False,
                '',
            ),
        ]

        for autor, perfil, calif, titulo, comentario, verificada, respuesta in resenas_seed:
            resena, created_r = Resena.objects.get_or_create(
                cliente=autor,
                trabajador=perfil,
                defaults={
                    'calificacion': calif,
                    'titulo': titulo,
                    'comentario': comentario,
                    'verificada': verificada,
                    'respuesta': respuesta,
                    'fecha_respuesta': timezone.now() if respuesta else None,
                },
            )
            if created_r:
                perfil.actualizar_calificacion()

        # 6. Conversaciones y mensajes precargados para probar el chat de inmediato
        conv_demo = Conversacion.obtener_o_crear(cliente_demo, perfil_demo.usuario)
        if not conv_demo.mensajes.exists():
            Mensaje.objects.create(
                conversacion=conv_demo,
                remitente=cliente_demo,
                contenido='Hola Carlos, acepté tu propuesta para el cambio de mezcladora. ¿Podrías venir mañana a las 10:00 AM?',
                leido=True,
            )
            Mensaje.objects.create(
                conversacion=conv_demo,
                remitente=perfil_demo.usuario,
                contenido='Hola Sofía, con gusto. A las 10:00 AM paso con la herramienta y revisamos también la válvula del tinaco.',
                leido=False,
            )
            Conversacion.objects.filter(pk=conv_demo.pk).update(updated_at=timezone.now())

        conv_laura = Conversacion.obtener_o_crear(cliente_demo, perfil_laura.usuario)
        if not conv_laura.mensajes.exists():
            Mensaje.objects.create(
                conversacion=conv_laura,
                remitente=perfil_laura.usuario,
                contenido='Hola Sofía, te envié cotización para el centro de carga en cocina. Cualquier duda sobre materiales estoy atenta.',
                leido=False,
            )
            Conversacion.objects.filter(pk=conv_laura.pk).update(updated_at=timezone.now())

        # 7. Notificaciones iniciales si el usuario aún no tiene
        if not Notificacion.objects.filter(usuario=cliente_demo).exists():
            Notificacion.objects.create(
                usuario=cliente_demo,
                tipo='trabajo',
                titulo='Recibiste 2 propuestas en tu solicitud eléctrica',
                mensaje='Laura Ríos y Carlos Mendoza enviaron cotizaciones para tu instalación en cocina.',
                enlace=f'/mis-solicitudes/{trabajo_abierto_elec.id}',
            )
            Notificacion.objects.create(
                usuario=cliente_demo,
                tipo='mensaje',
                titulo='Nuevo mensaje de Carlos Mendoza',
                mensaje='Confirmación de horario para mañana a las 10:00 AM.',
                enlace=f'/chat/{conv_demo.id}',
            )

        if not Notificacion.objects.filter(usuario=perfil_demo.usuario).exists():
            Notificacion.objects.create(
                usuario=perfil_demo.usuario,
                tipo='trabajo',
                titulo='Nueva solicitud urgente en Plomería',
                mensaje='Reparación de fuga en calentador solar en Colima.',
                enlace=f'/enviar-propuesta/{trabajo_abierto_plomeria.id}',
            )

        self.stdout.write(self.style.SUCCESS(
            f'Seed demo completado: {Usuario.objects.count()} usuarios, '
            f'{PerfilTrabajador.objects.count()} trabajadores, '
            f'{Trabajo.objects.count()} trabajos, '
            f'{Cotizacion.objects.count()} cotizaciones, '
            f'{Resena.objects.count()} resenas, '
            f'{Conversacion.objects.count()} conversaciones.'
        ))
