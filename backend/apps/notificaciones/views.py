"""
Views para Notificaciones
"""
from rest_framework import viewsets, mixins
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Notificacion
from .serializers import NotificacionSerializer


class NotificacionViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """ViewSet de lectura/gestión para notificaciones del usuario actual"""

    serializer_class = NotificacionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notificacion.objects.filter(usuario=self.request.user).order_by('-created_at')

    @action(detail=False, methods=['get'])
    def no_leidas(self, request):
        notificaciones = self.get_queryset().filter(leida=False)[:20]
        total = self.get_queryset().filter(leida=False).count()
        serializer = self.get_serializer(notificaciones, many=True)

        return Response({
            'count': total,
            'notificaciones': serializer.data
        })

    @action(detail=True, methods=['post'])
    def marcar_leida(self, request, pk=None):
        notificacion = self.get_object()
        notificacion.leida = True
        notificacion.save(update_fields=['leida'])
        return Response({'message': 'Notificación marcada como leída'})

    @action(detail=False, methods=['post'])
    def marcar_todas_leidas(self, request):
        self.get_queryset().filter(leida=False).update(leida=True)
        return Response({'message': 'Todas las notificaciones marcadas como leídas'})

    @action(detail=False, methods=['delete'])
    def eliminar_leidas(self, request):
        count = self.get_queryset().filter(leida=True).delete()[0]
        return Response({'message': f'{count} notificaciones eliminadas'})
