"""
Suite de pruebas de integración para seguridad (RBAC/IDOR/Demo),
flujo completo de trabajos/cotizaciones/reseñas/búsqueda y chat (REST + WebSocket).
"""
import asyncio
from django.test import override_settings
from rest_framework.test import APITestCase, APITransactionTestCase
from rest_framework_simplejwt.tokens import RefreshToken
from channels.testing import WebsocketCommunicator

from config.asgi import application
from apps.usuarios.models import Usuario
from apps.perfiles.models import PerfilTrabajador
from apps.trabajos.models import Trabajo, Cotizacion
from apps.chat.models import Conversacion, Mensaje
from apps.notificaciones.models import Notificacion


class SecurityAndFlowsTestCase(APITestCase):
    def setUp(self):
        self.cliente = Usuario.objects.create_user(
            email='cliente@example.com',
            password='PasswordSeguro123!',
            nombre='Ana',
            apellido='Gomez',
            telefono='3121112233',
            rol='cliente',
        )
        self.trabajador_u1 = Usuario.objects.create_user(
            email='trabajador1@example.com',
            password='PasswordSeguro123!',
            nombre='Carlos',
            apellido='Perez',
            telefono='3124445566',
            rol='trabajador',
        )
        self.trabajador_u2 = Usuario.objects.create_user(
            email='trabajador2@example.com',
            password='PasswordSeguro123!',
            nombre='Luis',
            apellido='Diaz',
            telefono='3127778899',
            rol='trabajador',
        )
        self.perfil1 = PerfilTrabajador.objects.create(
            usuario=self.trabajador_u1,
            titulo_profesional='Plomero Residencial',
            categoria='plomeria',
            categorias=['plomeria', 'electricidad'],
            especialidades=['Fugas', 'Boiler'],
            experiencia_anos=6,
            descripcion='Especialista en fugas y tuberías en Colima.',
            ubicacion='Colima Centro',
            zona_servicio=['Colima', 'Villa de Álvarez'],
            tarifa_hora=300,
            tarifa_minima=500,
            disponible=True,
        )
        self.perfil2 = PerfilTrabajador.objects.create(
            usuario=self.trabajador_u2,
            titulo_profesional='Plomero Industrial',
            categoria='plomeria',
            categorias=['plomeria'],
            experiencia_anos=4,
            descripcion='Instalaciones sanitarias.',
            ubicacion='Manzanillo',
            zona_servicio=['Manzanillo'],
            tarifa_hora=350,
            tarifa_minima=600,
            disponible=True,
        )

    def _auth_headers(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def test_health_endpoint(self):
        res = self.client.get('/api/health/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['status'], 'ok')

    def test_cannot_register_or_escalate_to_admin(self):
        res = self.client.post('/api/auth/register/', {
            'email': 'hacker@example.com',
            'password': 'PasswordSeguro123!',
            'password_confirm': 'PasswordSeguro123!',
            'nombre': 'Hacker',
            'apellido': 'Test',
            'rol': 'admin',
        }, format='json')
        self.assertEqual(res.status_code, 400)

        res2 = self.client.patch(
            '/api/usuarios/update_profile/',
            {'rol': 'admin'},
            format='json',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(res2.status_code, 400)
        self.cliente.refresh_from_db()
        self.assertEqual(self.cliente.rol, 'cliente')

    def test_usuario_idor_and_verify_blocked(self):
        # Un usuario no puede listar otros usuarios ni ver ni borrar otra cuenta
        list_res = self.client.get('/api/usuarios/', **self._auth_headers(self.cliente))
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(list_res.data['count'], 1)

        other_res = self.client.get(
            f'/api/usuarios/{self.trabajador_u1.id}/',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(other_res.status_code, 404)

        del_res = self.client.delete(
            f'/api/usuarios/{self.trabajador_u1.id}/',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(del_res.status_code, 404)

        ver_res = self.client.post(
            f'/api/usuarios/{self.cliente.id}/verificar/',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(ver_res.status_code, 403)

    @override_settings(
        DEMO_MODE=True,
        DEMO_PROTECTED_EMAILS={'cliente.demo@tarocajobs.mx', 'trabajador.demo@tarocajobs.mx'},
    )
    def test_demo_accounts_protected(self):
        demo_user = Usuario.objects.create_user(
            email='cliente.demo@tarocajobs.mx',
            password='DemoPassword123!',
            nombre='Demo',
            apellido='Cliente',
            rol='cliente',
        )
        headers = self._auth_headers(demo_user)

        pw_res = self.client.put('/api/auth/change-password/', {
            'old_password': 'DemoPassword123!',
            'new_password': 'NewPassword123!',
            'new_password_confirm': 'NewPassword123!',
        }, format='json', **headers)
        self.assertEqual(pw_res.status_code, 403)

        del_res = self.client.delete(f'/api/usuarios/{demo_user.id}/', **headers)
        self.assertEqual(del_res.status_code, 403)

        rol_res = self.client.patch(
            '/api/usuarios/update_profile/',
            {'rol': 'trabajador'},
            format='json',
            **headers,
        )
        self.assertEqual(rol_res.status_code, 403)

    def test_jwt_refresh_rotation_and_logout_blacklist(self):
        login_res = self.client.post('/api/auth/login/', {
            'email': 'cliente@example.com',
            'password': 'PasswordSeguro123!',
        }, format='json')
        self.assertEqual(login_res.status_code, 200)
        old_refresh = login_res.data['refresh']
        access = login_res.data['access']

        refresh_res = self.client.post('/api/auth/token/refresh/', {
            'refresh': old_refresh,
        }, format='json')
        self.assertEqual(refresh_res.status_code, 200)
        new_refresh = refresh_res.data['refresh']
        self.assertNotEqual(old_refresh, new_refresh)

        # El refresh anterior fue revocado (blacklisted)
        reuse_res = self.client.post('/api/auth/token/refresh/', {
            'refresh': old_refresh,
        }, format='json')
        self.assertEqual(reuse_res.status_code, 401)

        # Logout revoca el nuevo refresh
        logout_res = self.client.post(
            '/api/auth/logout/',
            {'refresh_token': new_refresh},
            format='json',
            HTTP_AUTHORIZATION=f'Bearer {access}',
        )
        self.assertEqual(logout_res.status_code, 200)

    def test_profile_verification_readonly_and_phone_not_leaked(self):
        # Perfil público no expone telefono
        pub_res = self.client.get(f'/api/perfiles/trabajadores/{self.perfil1.id}/')
        self.assertEqual(pub_res.status_code, 200)
        self.assertNotIn('telefono', pub_res.data['usuario'])

        # Trabajador no puede auto-verificarse
        patch_res = self.client.patch(
            f'/api/perfiles/trabajadores/{self.perfil1.id}/',
            {'identidad_verificada': True, 'domicilio_verificado': True},
            format='json',
            **self._auth_headers(self.trabajador_u1),
        )
        self.assertEqual(patch_res.status_code, 200)
        self.perfil1.refresh_from_db()
        self.assertFalse(self.perfil1.identidad_verificada)
        self.assertFalse(self.perfil1.domicilio_verificado)

    def test_full_job_quote_lifecycle_and_privacy(self):
        # Cliente crea solicitud con fechas vacías ("")
        create_res = self.client.post('/api/trabajos/trabajos/', {
            'titulo': 'Fuga en lavabo',
            'descripcion': 'Gotea debajo del lavabo principal.',
            'categoria': 'plomeria',
            'municipio': 'Colima',
            'modalidad': 'domicilio',
            'prioridad': 'urgente',
            'presupuesto_estimado': '',
            'fecha_deseada': '',
            'fecha_maxima_respuesta': '',
        }, format='json', **self._auth_headers(self.cliente))
        self.assertEqual(create_res.status_code, 201)
        job_id = create_res.data['id']

        # Trabajador no puede editar ni eliminar trabajo de otro
        bad_patch = self.client.patch(
            f'/api/trabajos/trabajos/{job_id}/',
            {'titulo': 'Modificado'},
            format='json',
            **self._auth_headers(self.trabajador_u1),
        )
        self.assertEqual(bad_patch.status_code, 403)

        # Trabajador 1 envía cotización
        q1_res = self.client.post(f'/api/trabajos/trabajos/{job_id}/cotizaciones/', {
            'precio': '650.00',
            'descripcion': 'Cambio de empaque y sifón.',
            'tiempo_estimado_horas': 2,
            'incluye_materiales': True,
        }, format='json', **self._auth_headers(self.trabajador_u1))
        self.assertEqual(q1_res.status_code, 201)
        q1_id = q1_res.data['id']

        # Trabajador 2 NO ve la cotización del Trabajador 1 en el detalle del trabajo
        t2_detail = self.client.get(
            f'/api/trabajos/trabajos/{job_id}/',
            **self._auth_headers(self.trabajador_u2),
        )
        self.assertEqual(t2_detail.status_code, 200)
        self.assertEqual(len(t2_detail.data['cotizaciones']), 0)

        # Cliente acepta cotización -> pasa a 'asignado' y crea conversación
        acc_res = self.client.post(
            f'/api/trabajos/cotizaciones/{q1_id}/aceptar/',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(acc_res.status_code, 200)
        self.assertIn('conversacion_id', acc_res.data)
        trabajo = Trabajo.objects.get(id=job_id)
        self.assertEqual(trabajo.estado, 'asignado')
        self.assertEqual(trabajo.trabajador_id, self.perfil1.id)

        # Trabajador asignado puede seguir viendo la solicitud
        t1_detail = self.client.get(
            f'/api/trabajos/trabajos/{job_id}/',
            **self._auth_headers(self.trabajador_u1),
        )
        self.assertEqual(t1_detail.status_code, 200)

        # Cliente marca trabajo como completado
        comp_res = self.client.post(
            f'/api/trabajos/trabajos/{job_id}/completar/',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(comp_res.data['estado'], 'completado')
        self.perfil1.refresh_from_db()
        self.assertEqual(self.perfil1.total_trabajos, 1)

        # Reseña verificada + prevención de duplicado sin 500
        rev_res = self.client.post('/api/resenas/', {
            'trabajador': self.perfil1.id,
            'calificacion': 5,
            'titulo': 'Excelente servicio',
            'comentario': 'Puntual y limpio.',
        }, format='json', **self._auth_headers(self.cliente))
        self.assertEqual(rev_res.status_code, 201)

        dup_res = self.client.post('/api/resenas/', {
            'trabajador': self.perfil1.id,
            'calificacion': 4,
            'titulo': 'Otra reseña',
            'comentario': 'Duplicada.',
        }, format='json', **self._auth_headers(self.cliente))
        self.assertEqual(dup_res.status_code, 400)

    def test_search_and_ranking_do_not_crash(self):
        search_res = self.client.get('/api/busqueda/trabajadores/?q=Plomero&disponible=true&categoria=electricidad')
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(search_res.data['total'], 1)

        rank_res = self.client.get('/api/busqueda/ranking/')
        self.assertEqual(rank_res.status_code, 200)
        self.assertGreaterEqual(len(rank_res.data), 2)

    def test_chat_rest_security(self):
        # Iniciar chat por REST
        init_res = self.client.post(
            '/api/chat/conversaciones/iniciar_chat/',
            {'usuario_id': self.trabajador_u1.id},
            format='json',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(init_res.status_code, 200)
        conv_id = init_res.data['id']
        self.assertEqual(init_res.data['otro_usuario']['id'], self.trabajador_u1.id)

        # Enviar mensaje por REST
        send_res = self.client.post(
            f'/api/chat/conversaciones/{conv_id}/enviar_mensaje/',
            {'contenido': 'Hola Carlos, confirmamos a las 5pm.'},
            format='json',
            **self._auth_headers(self.cliente),
        )
        self.assertEqual(send_res.status_code, 201)
        self.assertEqual(send_res.data['remitente']['id'], self.cliente.id)

        # Trabajador 2 (no participante) no puede acceder por REST
        intruder_res = self.client.get(
            f'/api/chat/conversaciones/{conv_id}/mensajes/',
            **self._auth_headers(self.trabajador_u2),
        )
        self.assertEqual(intruder_res.status_code, 404)


class ChatWebSocketSecurityTestCase(APITransactionTestCase):
    def test_websocket_auth_and_anti_spoofing(self):
        cliente = Usuario.objects.create_user(
            email='ws_cliente@example.com',
            password='PasswordSeguro123!',
            nombre='Ana',
            apellido='Gomez',
            rol='cliente',
        )
        trabajador_u1 = Usuario.objects.create_user(
            email='ws_trab1@example.com',
            password='PasswordSeguro123!',
            nombre='Carlos',
            apellido='Perez',
            rol='trabajador',
        )
        trabajador_u2 = Usuario.objects.create_user(
            email='ws_trab2@example.com',
            password='PasswordSeguro123!',
            nombre='Luis',
            apellido='Diaz',
            rol='trabajador',
        )
        conversacion = Conversacion.obtener_o_crear(cliente, trabajador_u1)
        t1_token = str(RefreshToken.for_user(trabajador_u1).access_token)
        t2_token = str(RefreshToken.for_user(trabajador_u2).access_token)

        async def _run_ws_checks():
            # 1. Sin token -> rechazado
            comm_anon = WebsocketCommunicator(application, f'/ws/chat/{conversacion.id}/')
            connected, _ = await comm_anon.connect()
            self.assertFalse(connected)

            # 2. Usuario no participante -> rechazado
            comm_other = WebsocketCommunicator(application, f'/ws/chat/{conversacion.id}/?token={t2_token}')
            connected, _ = await comm_other.connect()
            self.assertFalse(connected)

            # 3. Participante real intentando suplantar usuario_id -> se ignora suplantación
            comm_ok = WebsocketCommunicator(application, f'/ws/chat/{conversacion.id}/?token={t1_token}')
            connected, _ = await comm_ok.connect()
            self.assertTrue(connected)

            await comm_ok.send_json_to({
                'contenido': 'Perfecto, nos vemos a las 5pm.',
                'usuario_id': cliente.id,
            })
            received = await comm_ok.receive_json_from()
            self.assertEqual(received['type'], 'chat_message')
            self.assertEqual(received['message']['remitente']['id'], trabajador_u1.id)
            self.assertEqual(received['message']['contenido'], 'Perfecto, nos vemos a las 5pm.')
            await comm_ok.disconnect()

        asyncio.run(_run_ws_checks())
        self.assertEqual(Mensaje.objects.filter(conversacion=conversacion).count(), 1)
        self.assertTrue(Notificacion.objects.filter(usuario=cliente, tipo='mensaje').exists())


class DemoModeAndSeedTestCase(APITestCase):
    @override_settings(DEMO_MODE=True)
    def test_seed_demo_is_idempotent_and_demo_login_works(self):
        from django.core.management import call_command

        call_command('seed_demo')
        first_users = Usuario.objects.count()
        first_workers = PerfilTrabajador.objects.count()
        first_jobs = Trabajo.objects.count()

        # Ejecutar segunda vez para validar idempotencia
        call_command('seed_demo')
        self.assertEqual(Usuario.objects.count(), first_users)
        self.assertEqual(PerfilTrabajador.objects.count(), first_workers)
        self.assertEqual(Trabajo.objects.count(), first_jobs)
        self.assertGreaterEqual(first_workers, 7)

        # Demo login cliente
        c_res = self.client.post('/api/auth/demo-login/', {'role': 'cliente'}, format='json')
        self.assertEqual(c_res.status_code, 200)
        self.assertEqual(c_res.data['user']['email'], 'cliente.demo@tarocajobs.mx')
        self.assertIn('access', c_res.data)

        # Demo login trabajador
        w_res = self.client.post('/api/auth/demo-login/', {'role': 'trabajador'}, format='json')
        self.assertEqual(w_res.status_code, 200)
        self.assertEqual(w_res.data['user']['email'], 'trabajador.demo@tarocajobs.mx')

        # Asset estático servido vía /media/demo/
        img_res = self.client.get('/media/demo/avatar_plomero.png')
        self.assertEqual(img_res.status_code, 200)

    @override_settings(DEMO_MODE=False)
    def test_demo_login_disabled_when_demo_mode_false(self):
        res = self.client.post('/api/auth/demo-login/', {'role': 'cliente'}, format='json')
        self.assertEqual(res.status_code, 404)
