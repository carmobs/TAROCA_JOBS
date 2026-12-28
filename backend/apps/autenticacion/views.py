"""
Views para Autenticación (JWT)
"""
from django.conf import settings
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import (
    CustomTokenObtainPairSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
    serialize_user_summary,
)


def is_protected_demo_user(user):
    return (
        getattr(settings, 'DEMO_MODE', False)
        and getattr(user, 'email', '').lower() in getattr(settings, 'DEMO_PROTECTED_EMAILS', set())
    )


class CustomTokenObtainPairView(TokenObtainPairView):
    """Vista personalizada para obtener tokens JWT"""
    serializer_class = CustomTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    """Vista para registro de nuevos usuarios"""
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)

        return Response({
            'user': serialize_user_summary(user),
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            },
            'message': 'Usuario registrado exitosamente'
        }, status=status.HTTP_201_CREATED)


class ChangePasswordView(generics.UpdateAPIView):
    """Vista para cambiar contraseña"""
    serializer_class = ChangePasswordSerializer
    permission_classes = [IsAuthenticated]

    def update(self, request, *args, **kwargs):
        if is_protected_demo_user(request.user):
            return Response(
                {'detail': 'No está permitido cambiar la contraseña de una cuenta demo.'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            'message': 'Contraseña actualizada exitosamente'
        }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Vista para cerrar sesión (blacklist del refresh token)"""
    refresh_token = request.data.get('refresh_token') or request.data.get('refresh')
    if refresh_token:
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except Exception:
            # Si ya fue revocado o expiró, responder 200 para no bloquear cierre en frontend
            pass

    return Response({'message': 'Sesión cerrada exitosamente'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verify_token_view(request):
    """Vista para verificar si el token es válido"""
    return Response({
        'valid': True,
        'user': serialize_user_summary(request.user),
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def demo_login_view(request):
    """
    Acceso rápido en 1 clic para cuentas demo cuando DEMO_MODE=True.
    No expone contraseñas en el frontend y se deshabilita si DEMO_MODE=False.
    """
    if not getattr(settings, 'DEMO_MODE', False):
        return Response(
            {'detail': 'El modo demo no está habilitado.'},
            status=status.HTTP_404_NOT_FOUND
        )

    role = (request.data.get('role') or 'cliente').strip().lower()
    demo_emails = {
        'cliente': 'cliente.demo@tarocajobs.mx',
        'trabajador': 'trabajador.demo@tarocajobs.mx',
    }
    email = demo_emails.get(role)
    if not email:
        return Response(
            {'detail': 'Rol demo inválido. Usa cliente o trabajador.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    from apps.usuarios.models import Usuario
    user = Usuario.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response(
            {'detail': 'Cuenta demo no inicializada. Ejecuta python manage.py seed_demo.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    refresh = RefreshToken.for_user(user)
    user.actualizar_ultimo_acceso()

    return Response({
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': serialize_user_summary(user),
        'demo_mode': True,
    }, status=status.HTTP_200_OK)
