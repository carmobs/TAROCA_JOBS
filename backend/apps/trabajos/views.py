from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from django.db.models import Q
from django.db import connection
from .models import Trabajo, Cotizacion
from .serializers import (
    TrabajoListSerializer,
    TrabajoDetailSerializer,
    TrabajoCreateSerializer,
    CotizacionSerializer,
)
from apps.notificaciones.models import Notificacion
from apps.perfiles.models import PerfilTrabajador
from apps.chat.models import Conversacion


class TrabajoViewSet(viewsets.ModelViewSet):
    """ViewSet para gestionar trabajos/solicitudes"""
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base_query = Q(cliente=user) | Q(trabajador__usuario=user) | Q(cotizaciones__trabajador__usuario=user)
        estados_abiertos = ['abierto', 'abierta', 'activa']
        perfil = PerfilTrabajador.objects.filter(usuario=user).first()
        if perfil:
            categorias = perfil.categorias or []
            if not categorias and perfil.categoria:
                categorias = [perfil.categoria]

            if categorias:
                open_jobs_query = Q(estado__in=estados_abiertos) & Q(categoria__in=categorias)
                return Trabajo.objects.filter(base_query | open_jobs_query).select_related(
                    'cliente', 'trabajador__usuario'
                ).distinct()

        return Trabajo.objects.filter(base_query).select_related(
            'cliente', 'trabajador__usuario'
        ).distinct()

    def get_serializer_class(self):
        if self.action == 'create':
            return TrabajoCreateSerializer
        elif self.action == 'retrieve':
            return TrabajoDetailSerializer
        return TrabajoListSerializer

    def perform_create(self, serializer):
        trabajo = serializer.save()

        # Notificar a trabajadores de esta categoría (excepto al mismo creador)
        if connection.vendor == 'sqlite':
            trabajadores = [
                perfil for perfil in PerfilTrabajador.objects.select_related('usuario').exclude(usuario=self.request.user)
                if perfil.categoria == trabajo.categoria or (perfil.categorias and trabajo.categoria in perfil.categorias)
            ]
        else:
            trabajadores = PerfilTrabajador.objects.select_related('usuario').exclude(
                usuario=self.request.user
            ).filter(
                Q(categoria=trabajo.categoria) | Q(categorias__contains=[trabajo.categoria])
            )

        for perfil in trabajadores:
            Notificacion.objects.create(
                usuario=perfil.usuario,
                titulo=f'Nueva solicitud: {trabajo.titulo}',
                mensaje=f'Hay una nueva solicitud en la categoría {trabajo.categoria} ({trabajo.municipio}).',
                tipo='trabajo',
                enlace=f'/enviar-propuesta/{trabajo.id}',
            )

    def perform_update(self, serializer):
        trabajo = self.get_object()
        if trabajo.cliente != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('Solo el cliente dueño de la solicitud puede modificarla.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.cliente != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('Solo el cliente dueño de la solicitud puede eliminarla.')
        instance.delete()

    @action(detail=False, methods=['get'])
    def mis_solicitudes(self, request):
        """Obtener solicitudes creadas por el usuario autenticado"""
        trabajos = Trabajo.objects.filter(cliente=request.user).select_related('cliente', 'trabajador__usuario')
        serializer = TrabajoListSerializer(trabajos, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def solicitudes_abiertas(self, request):
        """Obtener solicitudes abiertas en las categorías del trabajador (excluyendo las propias)"""
        perfil = PerfilTrabajador.objects.filter(usuario=request.user).first()
        if not perfil:
            return Response({'error': 'No eres un trabajador registrado'}, status=status.HTTP_400_BAD_REQUEST)

        estados_abiertos = ['abierto', 'abierta', 'activa']
        categorias = perfil.categorias or []
        if not categorias and perfil.categoria:
            categorias = [perfil.categoria]

        trabajos = Trabajo.objects.filter(
            categoria__in=categorias,
            estado__in=estados_abiertos
        ).exclude(cliente=request.user).select_related('cliente', 'trabajador__usuario')

        serializer = TrabajoListSerializer(trabajos, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def mis_asignados(self, request):
        """Obtener trabajos asignados o completados donde el usuario es el trabajador"""
        perfil = PerfilTrabajador.objects.filter(usuario=request.user).first()
        if not perfil:
            return Response([], status=status.HTTP_200_OK)

        trabajos = Trabajo.objects.filter(trabajador=perfil).select_related('cliente', 'trabajador__usuario')
        serializer = TrabajoListSerializer(trabajos, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def completar(self, request, pk=None):
        """Marcar un trabajo asignado como completado (solo el cliente)"""
        trabajo = self.get_object()
        if trabajo.cliente != request.user:
            return Response(
                {'error': 'Solo el cliente puede marcar esta solicitud como completada.'},
                status=status.HTTP_403_FORBIDDEN
            )
        if trabajo.estado != 'asignado':
            return Response(
                {'error': 'Solo se pueden completar trabajos que están asignados.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        trabajo.estado = 'completado'
        trabajo.save(update_fields=['estado', 'updated_at'])

        if trabajo.trabajador:
            trabajo.trabajador.total_trabajos += 1
            trabajo.trabajador.save(update_fields=['total_trabajos'])
            Notificacion.objects.create(
                usuario=trabajo.trabajador.usuario,
                titulo=f'Trabajo completado: {trabajo.titulo}',
                mensaje='El cliente marcó el trabajo como completado. Gracias por tu servicio.',
                tipo='trabajo',
                enlace='/mis-propuestas',
            )

        return Response(TrabajoDetailSerializer(trabajo, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def cancelar(self, request, pk=None):
        """Cancelar una solicitud abierta o asignada (solo el cliente)"""
        trabajo = self.get_object()
        if trabajo.cliente != request.user:
            return Response(
                {'error': 'Solo el cliente puede cancelar esta solicitud.'},
                status=status.HTTP_403_FORBIDDEN
            )
        if trabajo.estado not in ('abierto', 'asignado'):
            return Response(
                {'error': 'Esta solicitud ya no puede cancelarse.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        trabajo.estado = 'cancelado'
        trabajo.save(update_fields=['estado', 'updated_at'])

        if trabajo.trabajador:
            Notificacion.objects.create(
                usuario=trabajo.trabajador.usuario,
                titulo=f'Solicitud cancelada: {trabajo.titulo}',
                mensaje='El cliente canceló esta solicitud de servicio.',
                tipo='trabajo',
                enlace='/mis-propuestas',
            )

        return Response(TrabajoDetailSerializer(trabajo, context={'request': request}).data)

    @action(detail=True, methods=['get', 'post'])
    def cotizaciones(self, request, pk=None):
        """Obtener o crear cotizaciones para un trabajo"""
        trabajo = self.get_object()

        if request.method == 'GET':
            if trabajo.cliente == request.user:
                cotizaciones = Cotizacion.objects.filter(trabajo=trabajo).select_related('trabajador__usuario')
            else:
                cotizaciones = Cotizacion.objects.filter(
                    trabajo=trabajo,
                    trabajador__usuario=request.user
                ).select_related('trabajador__usuario')

            serializer = CotizacionSerializer(
                cotizaciones, many=True, context={'request': request, 'omit_trabajo': True}
            )
            return Response(serializer.data)

        elif request.method == 'POST':
            if trabajo.cliente == request.user:
                return Response(
                    {'error': 'No puedes enviar una cotización a tu propia solicitud.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if trabajo.estado != 'abierto':
                return Response(
                    {'error': 'Esta solicitud ya no acepta nuevas cotizaciones.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            perfil = PerfilTrabajador.objects.filter(usuario=request.user).first()
            if not perfil:
                return Response(
                    {'error': 'Necesitas registrarte como trabajador para enviar cotizaciones'},
                    status=status.HTTP_403_FORBIDDEN
                )

            if Cotizacion.objects.filter(trabajo=trabajo, trabajador=perfil).exists():
                return Response(
                    {'error': 'Ya has enviado una cotización para este trabajo'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            serializer = CotizacionSerializer(data=request.data, context={'request': request})
            if serializer.is_valid():
                cotizacion = serializer.save(trabajo=trabajo, trabajador=perfil)

                Notificacion.objects.create(
                    usuario=trabajo.cliente,
                    titulo=f'Nueva propuesta: {trabajo.titulo}',
                    mensaje=f'{perfil.usuario.nombre_completo} propone ${cotizacion.precio}',
                    tipo='trabajo',
                    enlace=f'/mis-solicitudes/{trabajo.id}',
                )

                return Response(
                    CotizacionSerializer(cotizacion, context={'request': request}).data,
                    status=status.HTTP_201_CREATED
                )

            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CotizacionViewSet(viewsets.ModelViewSet):
    """ViewSet para gestionar cotizaciones"""
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CotizacionSerializer

    def get_queryset(self):
        user = self.request.user
        return Cotizacion.objects.filter(
            Q(trabajador__usuario=user) | Q(trabajo__cliente=user)
        ).select_related('trabajo__cliente', 'trabajador__usuario')

    def create(self, request, *args, **kwargs):
        return Response(
            {'error': 'Usa POST /api/trabajos/trabajos/<id>/cotizaciones/ para crear una cotización.'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )

    def perform_update(self, serializer):
        cotizacion = self.get_object()
        if cotizacion.trabajador.usuario != self.request.user:
            raise PermissionDenied('Solo el trabajador autor puede modificar esta cotización.')
        if cotizacion.estado != 'pendiente':
            raise PermissionDenied('Solo se pueden modificar cotizaciones pendientes.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.trabajador.usuario != self.request.user:
            raise PermissionDenied('Solo el trabajador autor puede eliminar esta cotización.')
        if instance.estado != 'pendiente':
            raise PermissionDenied('No se puede eliminar una cotización ya aceptada o rechazada.')
        instance.delete()

    @action(detail=False, methods=['get'])
    def mis_propuestas(self, request):
        """Obtener propuestas que el trabajador ha enviado"""
        perfil = PerfilTrabajador.objects.filter(usuario=request.user).first()
        if not perfil:
            return Response(
                {'error': 'No eres un trabajador registrado'},
                status=status.HTTP_403_FORBIDDEN
            )

        cotizaciones = Cotizacion.objects.filter(trabajador=perfil).select_related(
            'trabajo', 'trabajo__cliente', 'trabajador__usuario'
        ).order_by('-created_at')

        serializer = CotizacionSerializer(cotizaciones, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def aceptar(self, request, pk=None):
        """Aceptar una cotización (solo el cliente dueño de la solicitud)"""
        cotizacion = self.get_object()

        if cotizacion.trabajo.cliente != request.user:
            return Response(
                {'error': 'Solo el cliente puede aceptar esta cotización'},
                status=status.HTTP_403_FORBIDDEN
            )

        if cotizacion.trabajo.estado != 'abierto' or cotizacion.estado != 'pendiente':
            return Response(
                {'error': 'Esta cotización ya no puede ser aceptada.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        cotizacion.estado = 'aceptada'
        cotizacion.save(update_fields=['estado', 'updated_at'])

        # El trabajo pasa a 'asignado' (en progreso), no directo a 'completado'
        trabajo = cotizacion.trabajo
        trabajo.estado = 'asignado'
        trabajo.trabajador = cotizacion.trabajador
        trabajo.save(update_fields=['estado', 'trabajador', 'updated_at'])

        # Rechazar automáticamente el resto de cotizaciones pendientes
        Cotizacion.objects.filter(
            trabajo=trabajo
        ).exclude(id=cotizacion.id).update(estado='rechazada')

        # Garantizar conversación lista entre cliente y trabajador
        conversacion = Conversacion.obtener_o_crear(trabajo.cliente, cotizacion.trabajador.usuario)

        Notificacion.objects.create(
            usuario=cotizacion.trabajador.usuario,
            titulo=f'Propuesta aceptada: {trabajo.titulo}',
            mensaje=f'{trabajo.cliente.nombre_completo} aceptó tu propuesta por ${cotizacion.precio}.',
            tipo='trabajo',
            enlace=f'/chat/{conversacion.id}',
        )

        data = self.get_serializer(cotizacion).data
        data['conversacion_id'] = conversacion.id
        return Response(data)

    @action(detail=True, methods=['post'])
    def rechazar(self, request, pk=None):
        """Rechazar una cotización (solo el cliente)"""
        cotizacion = self.get_object()

        if cotizacion.trabajo.cliente != request.user:
            return Response(
                {'error': 'Solo el cliente puede rechazar esta cotización'},
                status=status.HTTP_403_FORBIDDEN
            )

        if cotizacion.estado != 'pendiente':
            return Response(
                {'error': 'Solo se pueden rechazar cotizaciones pendientes.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        cotizacion.estado = 'rechazada'
        cotizacion.save(update_fields=['estado', 'updated_at'])

        Notificacion.objects.create(
            usuario=cotizacion.trabajador.usuario,
            titulo=f'Cotización rechazada: {cotizacion.trabajo.titulo}',
            mensaje='El cliente eligió otra propuesta para esta solicitud.',
            tipo='trabajo',
            enlace='/mis-propuestas',
        )

        serializer = self.get_serializer(cotizacion)
        return Response(serializer.data)
