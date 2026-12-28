"""
Consumers para WebSocket Chat con autenticación JWT y validación de participantes.
"""
import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone
from apps.notificaciones.models import Notificacion
from .models import Conversacion, Mensaje
from .serializers import MensajeSerializer


class ChatConsumer(AsyncWebsocketConsumer):
    """Consumer seguro para chat en tiempo real"""

    async def connect(self):
        self.user = self.scope.get('user')
        if not self.user or not self.user.is_authenticated:
            await self.close(code=4401)
            return

        self.conversacion_id = self.scope['url_route']['kwargs']['conversacion_id']
        es_participante = await self.verificar_participante(self.conversacion_id, self.user.id)
        if not es_participante:
            await self.close(code=4403)
            return

        self.room_group_name = f'chat_{self.conversacion_id}'

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name'):
            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )

    async def receive(self, text_data):
        if not self.user or not self.user.is_authenticated:
            await self.close(code=4401)
            return

        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({'type': 'error', 'detail': 'JSON inválido'}))
            return

        contenido = (data.get('contenido') or data.get('mensaje') or '').strip()
        if not contenido:
            return
        if len(contenido) > 2000:
            contenido = contenido[:2000]

        mensaje_data = await self.guardar_mensaje(
            self.conversacion_id,
            self.user.id,
            contenido
        )

        if not mensaje_data:
            await self.close(code=4403)
            return

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'chat_message',
                'message': mensaje_data,
            }
        )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({
            'type': 'chat_message',
            'message': event['message'],
        }))

    @database_sync_to_async
    def verificar_participante(self, conversacion_id, user_id):
        try:
            conversacion = Conversacion.objects.get(id=conversacion_id)
            return user_id in (conversacion.participante_1_id, conversacion.participante_2_id)
        except (Conversacion.DoesNotExist, ValueError):
            return False

    @database_sync_to_async
    def guardar_mensaje(self, conversacion_id, user_id, contenido):
        try:
            conversacion = Conversacion.objects.select_related(
                'participante_1', 'participante_2'
            ).get(id=conversacion_id)
        except Conversacion.DoesNotExist:
            return None

        if user_id not in (conversacion.participante_1_id, conversacion.participante_2_id):
            return None

        remitente = conversacion.participante_1 if conversacion.participante_1_id == user_id else conversacion.participante_2
        destinatario = conversacion.participante_2 if conversacion.participante_1_id == user_id else conversacion.participante_1

        mensaje = Mensaje.objects.create(
            conversacion=conversacion,
            remitente=remitente,
            contenido=contenido
        )
        Conversacion.objects.filter(pk=conversacion.pk).update(updated_at=timezone.now())

        Notificacion.objects.create(
            usuario=destinatario,
            titulo=f'Nuevo mensaje de {remitente.nombre_completo}',
            mensaje=contenido[:140],
            tipo='mensaje',
            enlace=f'/chat/{conversacion.id}',
        )

        return MensajeSerializer(mensaje).data
