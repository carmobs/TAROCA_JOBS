"""
Servicios de búsqueda y algoritmos de matching
"""
from django.db import connection
from django.db.models import Q
from apps.perfiles.models import PerfilTrabajador


class BusquedaService:
    """Servicio para búsqueda y filtrado de trabajadores"""

    @staticmethod
    def buscar_trabajadores(query_params):
        queryset = PerfilTrabajador.objects.select_related('usuario').filter(
            usuario__is_active=True
        )

        # Búsqueda por texto (nombre, apellido, título profesional, descripción, ubicación, especialidades)
        texto = query_params.get('q', '').strip()
        if texto:
            if connection.vendor == 'sqlite':
                texto_lower = texto.lower()
                matching_ids = []
                for p in queryset:
                    especialidades_txt = ' '.join(p.especialidades or []).lower()
                    haystack = ' '.join([
                        p.usuario.nombre or '',
                        p.usuario.apellido or '',
                        p.titulo_profesional or '',
                        p.descripcion or '',
                        p.ubicacion or '',
                        especialidades_txt,
                    ]).lower()
                    if texto_lower in haystack:
                        matching_ids.append(p.id)
                queryset = queryset.filter(id__in=matching_ids)
            else:
                queryset = queryset.filter(
                    Q(titulo_profesional__icontains=texto) |
                    Q(descripcion__icontains=texto) |
                    Q(ubicacion__icontains=texto) |
                    Q(especialidades__icontains=texto) |
                    Q(usuario__nombre__icontains=texto) |
                    Q(usuario__apellido__icontains=texto)
                )

        # Filtro por categoría (principal o dentro del arreglo JSON categorias)
        categoria = query_params.get('categoria', '').strip()
        if categoria:
            if connection.vendor == 'sqlite':
                matching_ids = [
                    p.id for p in queryset
                    if p.categoria == categoria or (p.categorias and categoria in p.categorias)
                ]
                queryset = queryset.filter(id__in=matching_ids)
            else:
                queryset = queryset.filter(
                    Q(categoria=categoria) | Q(categorias__contains=[categoria])
                )

        # Filtro por ubicación libre
        ubicacion = query_params.get('ubicacion', '').strip()
        if ubicacion:
            queryset = queryset.filter(ubicacion__icontains=ubicacion)

        # Filtro por uno o varios municipios
        municipios_raw = query_params.get('municipios', '').strip()
        if municipios_raw:
            municipios = [m.strip() for m in municipios_raw.split(',') if m.strip()]
            if municipios:
                if connection.vendor == 'sqlite':
                    matching_ids = []
                    for p in queryset:
                        zonas = p.zona_servicio or []
                        ubic = (p.ubicacion or '').lower()
                        if any(m in zonas or m.lower() in ubic for m in municipios):
                            matching_ids.append(p.id)
                    queryset = queryset.filter(id__in=matching_ids)
                else:
                    municipio_query = Q()
                    for municipio in municipios:
                        municipio_query |= Q(zona_servicio__contains=[municipio]) | Q(ubicacion__icontains=municipio)
                    queryset = queryset.filter(municipio_query)

        # Filtro por zona de servicio individual
        zona = query_params.get('zona', '').strip()
        if zona:
            if connection.vendor == 'sqlite':
                matching_ids = [p.id for p in queryset if p.zona_servicio and zona in p.zona_servicio]
                queryset = queryset.filter(id__in=matching_ids)
            else:
                queryset = queryset.filter(zona_servicio__contains=[zona])

        # Filtro por disponibilidad (parseo booleano seguro)
        disponible = query_params.get('disponible')
        if disponible is not None and str(disponible).strip() != '':
            queryset = queryset.filter(disponible=str(disponible).strip().lower() in ('true', '1', 'yes'))

        # Filtro por calificación mínima
        calificacion_min = query_params.get('calificacion_min') or query_params.get('min_calificacion')
        if calificacion_min:
            try:
                queryset = queryset.filter(calificacion_promedio__gte=float(calificacion_min))
            except ValueError:
                pass

        # Filtro por rango de precio
        precio_min = query_params.get('precio_min')
        precio_max = query_params.get('precio_max')
        if precio_min:
            try:
                queryset = queryset.filter(tarifa_hora__gte=float(precio_min))
            except ValueError:
                pass
        if precio_max:
            try:
                queryset = queryset.filter(tarifa_hora__lte=float(precio_max))
            except ValueError:
                pass

        # Ordenamiento
        orden = query_params.get('orden', 'calificacion')
        if orden == 'calificacion':
            queryset = queryset.order_by('-calificacion_promedio', '-total_resenas')
        elif orden == 'precio_asc':
            queryset = queryset.order_by('tarifa_hora')
        elif orden == 'precio_desc':
            queryset = queryset.order_by('-tarifa_hora')
        elif orden == 'trabajos':
            queryset = queryset.order_by('-total_trabajos')
        elif orden == 'reciente':
            queryset = queryset.order_by('-created_at')

        return queryset

    @staticmethod
    def obtener_categorias_populares():
        from django.db.models import Count

        categorias_dict = dict(PerfilTrabajador.CATEGORIAS)
        categorias_con_count = PerfilTrabajador.objects.values('categoria').annotate(
            total=Count('id')
        ).order_by('-total')

        return [
            {
                'id': cat['categoria'],
                'nombre': categorias_dict.get(cat['categoria'], cat['categoria']),
                'total': cat['total'],
            }
            for cat in categorias_con_count
        ]


class RecomendacionService:
    """Servicio para recomendaciones"""

    @staticmethod
    def recomendar_trabajadores(usuario, limite=5):
        return PerfilTrabajador.objects.select_related('usuario').filter(
            disponible=True,
            usuario__is_active=True,
            calificacion_promedio__gte=4.0
        ).order_by('-calificacion_promedio', '-total_trabajos')[:limite]


class RankingService:
    """Servicio para ranking de trabajadores"""

    @staticmethod
    def calcular_ranking(perfil):
        score = 0.0
        score += (float(perfil.calificacion_promedio) / 5.0) * 40.0
        trabajos_score = min(float(perfil.total_trabajos) / 100.0, 1.0)
        score += trabajos_score * 30.0

        verificaciones = int(bool(perfil.identidad_verificada)) + int(bool(perfil.domicilio_verificado))
        score += (verificaciones / 2.0) * 20.0

        if perfil.disponible:
            score += 10.0

        return round(score, 2)
