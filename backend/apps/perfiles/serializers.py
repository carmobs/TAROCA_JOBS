"""
Serializers para Perfiles
"""
from rest_framework import serializers
from .models import PerfilTrabajador, Portafolio
from apps.usuarios.serializers import UsuarioListSerializer


class PortafolioSerializer(serializers.ModelSerializer):
    """Serializer para portafolios"""

    class Meta:
        model = Portafolio
        fields = ['id', 'perfil', 'titulo', 'descripcion', 'tipo_media', 'archivo', 'orden', 'created_at']
        read_only_fields = ['id', 'perfil', 'created_at']


class PerfilTrabajadorSerializer(serializers.ModelSerializer):
    """Serializer completo para perfil de trabajador"""

    usuario = UsuarioListSerializer(read_only=True)
    portafolios = PortafolioSerializer(many=True, read_only=True)
    verificado = serializers.SerializerMethodField()

    def get_verificado(self, obj):
        return bool(obj.identidad_verificada or obj.domicilio_verificado)

    def to_internal_value(self, data):
        # Normalizar tarifas vacías a None y horario de texto a dict si aplica
        mutable = data.copy() if hasattr(data, 'copy') else dict(data)
        for decimal_field in ('tarifa_hora', 'tarifa_minima'):
            if mutable.get(decimal_field) == '':
                mutable[decimal_field] = None
        if isinstance(mutable.get('horario_disponibilidad'), str):
            texto = mutable['horario_disponibilidad'].strip()
            mutable['horario_disponibilidad'] = {'resumen': texto} if texto else {}
        return super().to_internal_value(mutable)

    def validate(self, attrs):
        categorias = attrs.get('categorias')
        categoria = attrs.get('categoria')

        if categorias is not None:
            categorias = [item for item in categorias if item]
            if not categorias:
                raise serializers.ValidationError({'categorias': 'Selecciona al menos una categoría'})
            attrs['categorias'] = categorias
            attrs['categoria'] = categorias[0]
        elif categoria:
            attrs['categorias'] = [categoria]

        return attrs

    class Meta:
        model = PerfilTrabajador
        fields = [
            'id', 'usuario', 'titulo_profesional', 'categoria', 'categorias', 'especialidades',
            'experiencia_anos', 'descripcion', 'modalidades_servicio', 'tiempo_respuesta_horas',
            'certificaciones', 'idiomas', 'herramientas', 'ubicacion', 'zona_servicio',
            'tarifa_hora', 'tarifa_minima', 'calificacion_promedio', 'total_trabajos',
            'total_resenas', 'disponible', 'horario_disponibilidad',
            'identidad_verificada', 'domicilio_verificado', 'verificado',
            'foto_perfil', 'foto_portada', 'portafolios',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'calificacion_promedio', 'total_trabajos', 'total_resenas',
            'identidad_verificada', 'domicilio_verificado', 'verificado',
            'created_at', 'updated_at'
        ]


class PerfilTrabajadorListSerializer(serializers.ModelSerializer):
    """Serializer para listar perfiles (datos públicos resumidos)"""

    usuario_id = serializers.IntegerField(source='usuario.id', read_only=True)
    nombre = serializers.CharField(source='usuario.nombre_completo', read_only=True)
    verificado = serializers.SerializerMethodField()

    def get_verificado(self, obj):
        return bool(obj.identidad_verificada or obj.domicilio_verificado)

    class Meta:
        model = PerfilTrabajador
        fields = [
            'id', 'usuario_id', 'nombre', 'titulo_profesional', 'categoria', 'categorias',
            'especialidades', 'descripcion', 'ubicacion', 'zona_servicio',
            'modalidades_servicio', 'tiempo_respuesta_horas', 'calificacion_promedio',
            'total_resenas', 'total_trabajos', 'tarifa_hora', 'tarifa_minima',
            'disponible', 'verificado', 'foto_perfil', 'foto_portada'
        ]
