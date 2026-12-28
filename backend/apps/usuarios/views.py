"""
Views para Usuarios
"""
from django.conf import settings
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from .models import Usuario
from .serializers import (
    UsuarioSerializer,
    UsuarioCreateSerializer,
    UsuarioUpdateSerializer,
    UsuarioListSerializer,
)


def _is_protected_demo_user(usuario):
    return (
        getattr(settings, 'DEMO_MODE', False)
        and getattr(usuario, 'email', '').lower() in getattr(settings, 'DEMO_PROTECTED_EMAILS', set())
    )


class UsuarioViewSet(viewsets.ModelViewSet):
    """
    ViewSet para gestión de usuarios con aislamiento estricto por propietario.
    """
    serializer_class = UsuarioSerializer

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Usuario.objects.none()
        if user.is_staff or user.is_superuser:
            return Usuario.objects.all()
        return Usuario.objects.filter(pk=user.pk)

    def get_serializer_class(self):
        if self.action == 'create':
            return UsuarioCreateSerializer
        elif self.action in ['update', 'partial_update', 'update_profile']:
            return UsuarioUpdateSerializer
        elif self.action == 'list':
            return UsuarioListSerializer
        return UsuarioSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        if self.action == 'verificar':
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def _validate_demo_role_change(self, user, request_data):
        requested_rol = request_data.get('rol')
        if requested_rol and requested_rol != user.rol and _is_protected_demo_user(user):
            raise PermissionDenied('No se puede cambiar el rol de una cuenta demo.')

    def perform_update(self, serializer):
        instance = self.get_object()
        if instance != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para modificar este usuario.')
        self._validate_demo_role_change(instance, self.request.data)
        serializer.save()

    def perform_destroy(self, instance):
        if _is_protected_demo_user(instance):
            raise PermissionDenied('No está permitido eliminar una cuenta demo.')
        if instance != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para eliminar este usuario.')
        instance.delete()

    @action(detail=False, methods=['get'])
    def me(self, request):
        """Obtener información del usuario actual"""
        serializer = UsuarioSerializer(request.user, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['put', 'patch'], parser_classes=[MultiPartParser, FormParser, JSONParser])
    def update_profile(self, request):
        """Actualizar perfil del usuario actual"""
        self._validate_demo_role_change(request.user, request.data)
        serializer = UsuarioUpdateSerializer(
            request.user,
            data=request.data,
            partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UsuarioSerializer(request.user, context={'request': request}).data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def verificar(self, request, pk=None):
        """Verificar usuario (solo administradores)"""
        usuario = self.get_object()
        usuario.is_verificado = True
        usuario.save(update_fields=['is_verificado'])
        return Response({'status': 'Usuario verificado'})
