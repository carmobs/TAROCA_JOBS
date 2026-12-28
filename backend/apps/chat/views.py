"""
Views para Chat (REST + sincronización con WebSockets)
"""
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.notificaciones.models import Notificacion
from apps.usuarios.models import Usuario
from .models import Conversacion, Mensaje
from .serializers import ConversacionSerializer, MensajeSerializer


class ConversacionViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """ViewSet para gestión segura de conversaciones del usuario autenticado"""

    serializer_class = ConversacionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Conversacion.objects.filter(
            Q(participante_1=user) | Q(participante_2=user)
        ).select_related('participante_1', 'participante_2').order_by('-updated_at')

    @action(detail=False, methods=['post'])
    def iniciar_chat(self, request):
        """Iniciar u obtener conversación existente con otro usuario"""
        otro_usuario_id = request.data.get('usuario_id')

        if not otro_usuario_id:
            return Response(
                {'error': 'usuario_id es requerido'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            otro_usuario = Usuario.objects.get(id=otro_usuario_id, is_active=True)
        except (Usuario.DoesNotExist, ValueError):
            return Response(
                {'error': 'Usuario no encontrado'},
                status=status.HTTP_404_NOT_FOUND
            )

        if otro_usuario.id == request.user.id:
            return Response(
                {'error': 'No puedes iniciar un chat contigo mismo'},
                status=status.HTTP_400_BAD_REQUEST
            )

        conversacion = Conversacion.obtener_o_crear(request.user, otro_usuario)
        serializer = self.get_serializer(conversacion)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'])
    def resumen_no_leidos(self, request):
        """Total de mensajes no leídos en todas las conversaciones del usuario"""
        total = Mensaje.objects.filter(
            Q(conversacion__participante_1=request.user) | Q(conversacion__participante_2=request.user),
            leido=False,
        ).exclude(remitente=request.user).count()
        return Response({'unread_count': total})

    @action(detail=True, methods=['get'])
    def mensajes(self, request, pk=None):
        """Obtener mensajes de una conversación y marcar recibidos como leídos"""
        conversacion = self.get_object()

        if request.user.id not in (conversacion.participante_1_id, conversacion.participante_2_id):
            return Response(
                {'error': 'No tienes acceso a esta conversación'},
                status=status.HTTP_403_FORBIDDEN
            )

        conversacion.mensajes.filter(
            leido=False
        ).exclude(
            remitente=request.user
        ).update(leido=True)

        mensajes = conversacion.mensajes.select_related('remitente').order_by('created_at')
        serializer = MensajeSerializer(mensajes, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def enviar_mensaje(self, request, pk=None):
        """Enviar mensaje por REST y difundir a los suscriptores WebSocket de la sala"""
        conversacion = self.get_object()

        if request.user.id not in (conversacion.participante_1_id, conversacion.participante_2_id):
            return Response(
                {'error': 'No tienes acceso a esta conversación'},
                status=status.HTTP_403_FORBIDDEN
            )

        contenido = (request.data.get('contenido') or '').strip()
        if not contenido:
            return Response(
                {'error': 'contenido es requerido'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if len(contenido) > 2000:
            contenido = contenido[:2000]

        mensaje = Mensaje.objects.create(
            conversacion=conversacion,
            remitente=request.user,
            contenido=contenido
        )
        Conversacion.objects.filter(pk=conversacion.pk).update(updated_at=timezone.now())

        destinatario = (
            conversacion.participante_2
            if conversacion.participante_1_id == request.user.id
            else conversacion.participante_1
        )
        Notificacion.objects.create(
            usuario=destinatario,
            titulo=f'Nuevo mensaje de {request.user.nombre_completo}',
            mensaje=contenido[:140],
            tipo='mensaje',
            enlace=f'/chat/{conversacion.id}',
        )

        serialized_data = MensajeSerializer(mensaje, context={'request': request}).data

        # Notificar en tiempo real a clientes WebSocket conectados a esta conversación
        channel_layer = get_channel_layer()
        if channel_layer is not None:
            try:
                async_to_sync(channel_layer.group_send)(
                    f'chat_{conversacion.id}',
                    {
                        'type': 'chat_message',
                        'message': serialized_data,
                    }
                )
            except Exception:
                pass

        return Response(serialized_data, status=status.HTTP_201_CREATED)


class MensajeViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet de solo lectura para mensajes del usuario actual"""

    serializer_class = MensajeSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Mensaje.objects.filter(
            Q(conversacion__participante_1=user) |
            Q(conversacion__participante_2=user)
        ).select_related('remitente', 'conversacion').order_by('-created_at')
