"""
Serializers para Autenticación
"""
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from apps.usuarios.models import Usuario

ALLOWED_PUBLIC_ROLES = ('cliente', 'trabajador')


def serialize_user_summary(user):
    foto_url = None
    if getattr(user, 'foto_perfil', None):
        try:
            foto_url = user.foto_perfil.url
        except ValueError:
            foto_url = None

    return {
        'id': user.id,
        'email': user.email,
        'nombre': user.nombre,
        'apellido': user.apellido,
        'nombre_completo': user.nombre_completo,
        'telefono': user.telefono,
        'foto_perfil': foto_url,
        'rol': user.rol,
        'is_verificado': user.is_verificado,
    }


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Serializer personalizado para JWT con información adicional"""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['email'] = user.email
        token['nombre'] = user.nombre
        token['rol'] = user.rol
        token['is_verificado'] = user.is_verificado
        return token

    def validate(self, attrs):
        if 'email' in attrs and isinstance(attrs['email'], str):
            attrs['email'] = attrs['email'].strip().lower()

        data = super().validate(attrs)
        data['user'] = serialize_user_summary(self.user)
        self.user.actualizar_ultimo_acceso()
        return data


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer para registro público de usuarios (solo cliente o trabajador)"""

    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    rol = serializers.ChoiceField(choices=ALLOWED_PUBLIC_ROLES, default='cliente', required=False)

    class Meta:
        model = Usuario
        fields = ['email', 'password', 'password_confirm', 'nombre', 'apellido', 'telefono', 'rol']

    def validate_email(self, value):
        normalized = value.strip().lower()
        if Usuario.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('Este correo ya está registrado')
        return normalized

    def validate_rol(self, value):
        if value not in ALLOWED_PUBLIC_ROLES:
            raise serializers.ValidationError('Rol inválido. Solo se permite cliente o trabajador.')
        return value

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password': 'Las contraseñas no coinciden'})
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        validated_data.setdefault('rol', 'cliente')
        return Usuario.objects.create_user(password=password, **validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    """Serializer para cambiar contraseña"""

    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True, min_length=8)
    new_password_confirm = serializers.CharField(required=True, write_only=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('La contraseña actual es incorrecta')
        return value

    def validate(self, data):
        if data['new_password'] != data['new_password_confirm']:
            raise serializers.ValidationError({'new_password': 'Las contraseñas no coinciden'})
        return data

    def save(self):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save()
        return user
