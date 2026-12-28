"""
Views para Reseñas
"""
from rest_framework import viewsets, status, serializers
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from django.utils import timezone
from .models import Resena, VotoUtil
from .serializers import (
    ResenaSerializer,
    CrearResenaSerializer,
    ResponderResenaSerializer,
)
from apps.notificaciones.models import Notificacion
from apps.trabajos.models import Trabajo


class ResenaViewSet(viewsets.ModelViewSet):
    """ViewSet para gestión de reseñas"""

    queryset = Resena.objects.select_related('cliente', 'trabajador__usuario')
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_serializer_class(self):
        if self.action == 'create':
            return CrearResenaSerializer
        return ResenaSerializer

    def get_queryset(self):
        queryset = super().get_queryset()

        trabajador_id = self.request.query_params.get('trabajador')
        if trabajador_id:
            queryset = queryset.filter(trabajador_id=trabajador_id)

        calificacion = self.request.query_params.get('calificacion')
        if calificacion:
            queryset = queryset.filter(calificacion=calificacion)

        if self.request.query_params.get('verificadas'):
            queryset = queryset.filter(verificada=True)

        return queryset.order_by('-created_at')

    def perform_create(self, serializer):
        trabajador = serializer.validated_data['trabajador']

        if trabajador.usuario_id == self.request.user.id:
            raise serializers.ValidationError('No puedes dejar una reseña en tu propio perfil.')

        if Resena.objects.filter(
            cliente=self.request.user,
            trabajador=trabajador
        ).exists():
            raise serializers.ValidationError('Ya has dejado una reseña para este trabajador.')

        tiene_trabajo = Trabajo.objects.filter(
            cliente=self.request.user,
            trabajador=trabajador,
            estado__in=['asignado', 'completado']
        ).exists()

        resena = serializer.save(cliente=self.request.user, verificada=tiene_trabajo)

        Notificacion.objects.create(
            usuario=trabajador.usuario,
            titulo='Nueva reseña recibida',
            mensaje=f'{self.request.user.nombre_completo} te calificó con {resena.calificacion}/5.',
            tipo='resena',
            enlace=f'/perfil/{trabajador.id}',
        )

    def perform_update(self, serializer):
        resena = self.get_object()
        if resena.cliente != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('Solo el autor puede editar esta reseña.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.cliente != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('Solo el autor puede eliminar esta reseña.')
        trabajador = instance.trabajador
        instance.delete()
        trabajador.actualizar_calificacion()

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def responder(self, request, pk=None):
        resena = self.get_object()

        if resena.trabajador.usuario != request.user:
            return Response(
                {'error': 'Solo el trabajador puede responder a esta reseña'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = ResponderResenaSerializer(data=request.data)
        if serializer.is_valid():
            resena.respuesta = serializer.validated_data['respuesta']
            resena.fecha_respuesta = timezone.now()
            resena.save(update_fields=['respuesta', 'fecha_respuesta', 'updated_at'])
            return Response(ResenaSerializer(resena).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def marcar_util(self, request, pk=None):
        resena = self.get_object()

        if VotoUtil.objects.filter(resena=resena, usuario=request.user).exists():
            return Response(
                {'message': 'Ya marcaste esta reseña como útil'},
                status=status.HTTP_400_BAD_REQUEST
            )

        VotoUtil.objects.create(resena=resena, usuario=request.user)
        resena.util_count += 1
        resena.save(update_fields=['util_count'])
        return Response({'message': 'Reseña marcada como útil', 'util_count': resena.util_count})

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def mis_resenas(self, request):
        resenas = Resena.objects.filter(cliente=request.user).select_related('cliente', 'trabajador__usuario')
        serializer = ResenaSerializer(resenas, many=True)
        return Response(serializer.data)
