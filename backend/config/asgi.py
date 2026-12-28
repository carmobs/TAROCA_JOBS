"""
ASGI config for Plataforma de Conexión Trabajadores
"""
import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

django_asgi_app = get_asgi_application()

# Import routing y middleware después de inicializar Django
from apps.chat import routing as chat_routing
from apps.chat.middleware import JWTAuthMiddleware

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    'websocket': JWTAuthMiddleware(
        URLRouter(
            chat_routing.websocket_urlpatterns
        )
    ),
})
