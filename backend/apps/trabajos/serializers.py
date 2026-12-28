from rest_framework import serializers
from .models import Trabajo, Cotizacion
from apps.usuarios.serializers import UsuarioListSerializer
from apps.perfiles.serializers import PerfilTrabajadorSerializer


class TrabajoResumenSerializer(serializers.ModelSerializer):
    """Resumen ligero de trabajo para evitar recursión dentro de cotizaciones."""
    cliente = UsuarioListSerializer(read_only=True)

    class Meta:
        model = Trabajo
        fields = [
            'id', 'cliente', 'titulo', 'descripcion', 'categoria',
            'municipio', 'modalidad', 'prioridad', 'presupuesto_estimado',
            'estado', 'created_at'
        ]
        read_only_fields = fields


class CotizacionSerializer(serializers.ModelSerializer):
    trabajador = PerfilTrabajadorSerializer(read_only=True)

    class Meta:
        model = Cotizacion
        fields = [
            'id', 'trabajo', 'trabajador', 'precio', 'descripcion', 'fecha_estimada',
            'tiempo_estimado_horas', 'vigencia_horas', 'incluye_materiales', 'estado', 'created_at'
        ]
        read_only_fields = ['id', 'trabajo', 'trabajador', 'estado', 'created_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self.context.get('omit_trabajo', False):
            data['trabajo'] = TrabajoResumenSerializer(instance.trabajo, context=self.context).data
        return data


class TrabajoListSerializer(serializers.ModelSerializer):
    cliente = UsuarioListSerializer(read_only=True)
    trabajador = PerfilTrabajadorSerializer(read_only=True)
    cotizaciones_count = serializers.SerializerMethodField()
    ya_cotizado = serializers.SerializerMethodField()

    class Meta:
        model = Trabajo
        fields = [
            'id', 'cliente', 'trabajador', 'titulo', 'descripcion', 'categoria', 'municipio',
            'modalidad', 'prioridad', 'presupuesto_estimado', 'fecha_deseada',
            'estado', 'cotizaciones_count', 'ya_cotizado', 'created_at'
        ]
        read_only_fields = ['id', 'cliente', 'trabajador', 'created_at']

    def get_cotizaciones_count(self, obj):
        return obj.cotizaciones.count()

    def get_ya_cotizado(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.cotizaciones.filter(trabajador__usuario=request.user).exists()


class TrabajoDetailSerializer(serializers.ModelSerializer):
    cliente = UsuarioListSerializer(read_only=True)
    trabajador = PerfilTrabajadorSerializer(read_only=True)
    cotizaciones = serializers.SerializerMethodField()
    es_propietario = serializers.SerializerMethodField()

    class Meta:
        model = Trabajo
        fields = [
            'id', 'cliente', 'trabajador', 'titulo', 'descripcion', 'categoria',
            'municipio', 'modalidad', 'prioridad', 'presupuesto_estimado',
            'fecha_deseada', 'fecha_maxima_respuesta', 'detalles_adicionales',
            'estado', 'cotizaciones', 'es_propietario', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'cliente', 'trabajador', 'estado', 'created_at', 'updated_at']

    def get_es_propietario(self, obj):
        request = self.context.get('request')
        return bool(request and request.user.is_authenticated and obj.cliente_id == request.user.id)

    def get_cotizaciones(self, obj):
        """
        El cliente dueño del trabajo ve todas las cotizaciones.
        Un trabajador solo puede ver su propia cotización (nunca las de competidores).
        """
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return []

        if obj.cliente_id == request.user.id:
            qs = obj.cotizaciones.select_related('trabajador__usuario').all()
        else:
            qs = obj.cotizaciones.select_related('trabajador__usuario').filter(
                trabajador__usuario=request.user
            )

        ctx = {**self.context, 'omit_trabajo': True}
        return CotizacionSerializer(qs, many=True, context=ctx).data


class TrabajoCreateSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(read_only=True)

    class Meta:
        model = Trabajo
        fields = [
            'id', 'titulo', 'descripcion', 'categoria', 'municipio', 'modalidad', 'prioridad',
            'presupuesto_estimado', 'fecha_deseada', 'fecha_maxima_respuesta', 'detalles_adicionales'
        ]

    def to_internal_value(self, data):
        mutable = data.copy() if hasattr(data, 'copy') else dict(data)
        for nullable_field in ('presupuesto_estimado', 'fecha_deseada', 'fecha_maxima_respuesta'):
            if mutable.get(nullable_field) == '':
                mutable[nullable_field] = None
        return super().to_internal_value(mutable)

    def create(self, validated_data):
        validated_data['cliente'] = self.context['request'].user
        return super().create(validated_data)
