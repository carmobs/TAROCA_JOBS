"""
Views para Perfiles
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.exceptions import PermissionDenied
from django.db import connection
from django.db.models import Q
from .models import PerfilTrabajador, Portafolio
from .serializers import (
    PerfilTrabajadorSerializer,
    PerfilTrabajadorListSerializer,
    PortafolioSerializer,
)


class PerfilTrabajadorViewSet(viewsets.ModelViewSet):
    """ViewSet para gestión de perfiles de trabajadores"""

    queryset = PerfilTrabajador.objects.select_related('usuario').prefetch_related('portafolios')
    serializer_class = PerfilTrabajadorSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_serializer_class(self):
        if self.action == 'list':
            return PerfilTrabajadorListSerializer
        return PerfilTrabajadorSerializer

    def create(self, request, *args, **kwargs):
        if PerfilTrabajador.objects.filter(usuario=request.user).exists():
            return Response(
                {'error': 'Ya existe un perfil de trabajador para este usuario'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(usuario=request.user)

        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_update(self, serializer):
        perfil = self.get_object()
        if perfil.usuario != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para modificar este perfil')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.usuario != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para eliminar este perfil')
        instance.delete()

    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticated])
    def crear(self, request):
        return self.create(request)

    def get_queryset(self):
        queryset = super().get_queryset()

        categoria = self.request.query_params.get('categoria')
        disponible = self.request.query_params.get('disponible')
        ubicacion = self.request.query_params.get('ubicacion')

        if categoria:
            if connection.vendor == 'sqlite':
                matching_ids = [
                    perfil.id for perfil in queryset
                    if perfil.categoria == categoria or (perfil.categorias and categoria in perfil.categorias)
                ]
                queryset = queryset.filter(id__in=matching_ids)
            else:
                queryset = queryset.filter(
                    Q(categoria=categoria) | Q(categorias__contains=[categoria])
                )
        if disponible is not None:
            queryset = queryset.filter(disponible=str(disponible).lower() == 'true')
        if ubicacion:
            queryset = queryset.filter(ubicacion__icontains=ubicacion)

        return queryset.order_by('-calificacion_promedio')

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def mi_perfil(self, request):
        try:
            perfil = PerfilTrabajador.objects.prefetch_related('portafolios').get(usuario=request.user)
            serializer = self.get_serializer(perfil)
            return Response(serializer.data)
        except PerfilTrabajador.DoesNotExist:
            return Response(
                {'error': 'No tienes un perfil de trabajador'},
                status=status.HTTP_404_NOT_FOUND
            )

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def agregar_portafolio(self, request, pk=None):
        perfil = self.get_object()
        if perfil.usuario != request.user:
            return Response(
                {'error': 'No tienes permiso para modificar este perfil'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = PortafolioSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(perfil=perfil)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PortafolioViewSet(viewsets.ModelViewSet):
    """ViewSet para gestión de portafolios con validación estricta de propiedad"""

    queryset = Portafolio.objects.select_related('perfil__usuario')
    serializer_class = PortafolioSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        queryset = super().get_queryset()
        perfil_id = self.request.query_params.get('perfil')

        if perfil_id:
            return queryset.filter(perfil_id=perfil_id)

        if self.request.user.is_authenticated:
            perfil = PerfilTrabajador.objects.filter(usuario=self.request.user).first()
            if perfil:
                return queryset.filter(perfil=perfil)

        return queryset.none()

    def perform_create(self, serializer):
        perfil = PerfilTrabajador.objects.filter(usuario=self.request.user).first()
        if not perfil:
            raise PermissionDenied('Necesitas un perfil de trabajador para subir portafolio')
        serializer.save(perfil=perfil)

    def perform_update(self, serializer):
        instance = self.get_object()
        if instance.perfil.usuario != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para modificar este elemento de portafolio')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.perfil.usuario != self.request.user and not self.request.user.is_staff:
            raise PermissionDenied('No tienes permiso para eliminar este elemento de portafolio')
        instance.delete()
