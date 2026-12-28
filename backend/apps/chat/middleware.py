"""
Middleware de autenticación JWT para Django Channels (WebSockets).
"""
from urllib.parse import parse_qs
from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import AccessToken
from apps.usuarios.models import Usuario


@database_sync_to_async
def _get_user_from_token(token_str):
    if not token_str:
        return AnonymousUser()
    try:
        access_token = AccessToken(token_str)
        user_id = access_token.get('user_id')
        if not user_id:
            return AnonymousUser()
        user = Usuario.objects.filter(id=user_id, is_active=True).first()
        return user if user else AnonymousUser()
    except Exception:
        return AnonymousUser()


class JWTAuthMiddleware(BaseMiddleware):
    """Autentica conexiones WebSocket mediante ?token=<JWT> en query string."""

    async def __call__(self, scope, receive, send):
        query_string = scope.get('query_string', b'').decode('utf-8')
        params = parse_qs(query_string)
        token_list = params.get('token', [])
        token = token_list[0] if token_list else None

        scope['user'] = await _get_user_from_token(token)
        return await super().__call__(scope, receive, send)
