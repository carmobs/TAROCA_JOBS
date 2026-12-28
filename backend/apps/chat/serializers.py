"""
Serializers para Chat
"""
from rest_framework import serializers
from .models import Conversacion, Mensaje
from apps.usuarios.serializers import UsuarioListSerializer


class MensajeSerializer(serializers.ModelSerializer):
    """Serializer para mensajes"""

    remitente = UsuarioListSerializer(read_only=True)

    class Meta:
        model = Mensaje
        fields = ['id', 'conversacion', 'remitente', 'contenido', 'leido', 'created_at']
        read_only_fields = ['id', 'conversacion', 'remitente', 'leido', 'created_at']


class ConversacionSerializer(serializers.ModelSerializer):
    """Serializer para conversaciones"""

    participante_1 = UsuarioListSerializer(read_only=True)
    participante_2 = UsuarioListSerializer(read_only=True)
    otro_usuario = serializers.SerializerMethodField()
    ultimo_mensaje = serializers.SerializerMethodField()
    mensajes_no_leidos = serializers.SerializerMethodField()

    class Meta:
        model = Conversacion
        fields = [
            'id', 'participante_1', 'participante_2', 'otro_usuario', 'activa',
            'ultimo_mensaje', 'mensajes_no_leidos', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_otro_usuario(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            other = obj.participante_2 if obj.participante_1_id == request.user.id else obj.participante_1
            return UsuarioListSerializer(other, context=self.context).data
        return UsuarioListSerializer(obj.participante_2, context=self.context).data

    def get_ultimo_mensaje(self, obj):
        ultimo = obj.mensajes.select_related('remitente').order_by('-created_at').first()
        if ultimo:
            return {
                'id': ultimo.id,
                'contenido': ultimo.contenido,
                'remitente_id': ultimo.remitente_id,
                'created_at': ultimo.created_at.isoformat(),
            }
        return None

    def get_mensajes_no_leidos(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.mensajes.filter(
                leido=False
            ).exclude(
                remitente=request.user
            ).count()
        return 0
