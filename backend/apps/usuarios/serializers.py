"""
Serializers para Usuarios
"""
from rest_framework import serializers
from .models import Usuario

ALLOWED_PUBLIC_ROLES = ('cliente', 'trabajador')


class UsuarioSerializer(serializers.ModelSerializer):
    """Serializer completo de usuario"""

    nombre_completo = serializers.ReadOnlyField()

    class Meta:
        model = Usuario
        fields = [
            'id', 'email', 'nombre', 'apellido', 'nombre_completo',
            'telefono', 'foto_perfil', 'rol', 'is_verificado', 'fecha_registro',
            'ultimo_acceso'
        ]
        read_only_fields = ['id', 'email', 'rol', 'is_verificado', 'fecha_registro', 'ultimo_acceso']


class UsuarioCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear usuarios (restringido a cliente o trabajador)"""

    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)
    rol = serializers.ChoiceField(choices=ALLOWED_PUBLIC_ROLES, default='cliente', required=False)

    class Meta:
        model = Usuario
        fields = [
            'email', 'password', 'password_confirm',
            'nombre', 'apellido', 'telefono', 'rol'
        ]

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
            raise serializers.ValidationError('Las contraseñas no coinciden')
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        validated_data.setdefault('rol', 'cliente')
        return Usuario.objects.create_user(password=password, **validated_data)


class UsuarioUpdateSerializer(serializers.ModelSerializer):
    """Serializer para actualizar perfil propio del usuario"""

    rol = serializers.ChoiceField(choices=ALLOWED_PUBLIC_ROLES, required=False)

    class Meta:
        model = Usuario
        fields = ['nombre', 'apellido', 'telefono', 'foto_perfil', 'rol']

    def validate_rol(self, value):
        if value not in ALLOWED_PUBLIC_ROLES:
            raise serializers.ValidationError('Rol inválido. Solo se permite cliente o trabajador.')
        return value


class UsuarioListSerializer(serializers.ModelSerializer):
    """Serializer para listar usuarios (datos públicos seguros, sin teléfono)"""

    nombre_completo = serializers.ReadOnlyField()

    class Meta:
        model = Usuario
        fields = ['id', 'nombre', 'apellido', 'nombre_completo', 'email', 'foto_perfil', 'rol', 'is_verificado']
