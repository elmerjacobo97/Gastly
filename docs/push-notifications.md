# Notificaciones push (PWA)

Eskala Cash se instala desde Safari (**Compartir → Agregar a inicio**) y recibe avisos a las 8am:

- **Pagos recurrentes y cuotas:** 3 días antes, el mismo día y un día después si siguen pendientes.
- **Préstamos:** el día de la devolución esperada, con el saldo neto por persona y moneda. Los que no tienen fecha no avisan.

En iPhone requiere iOS 16.4 o superior y abrir la app desde su ícono.

## Arquitectura

- `apps/web/public/sw.js` muestra el aviso. No guarda caché.
- `push_subscriptions` guarda un registro por dispositivo.
- `send-reminders` (8am Lima, ver [email-reminders.md](email-reminders.md)) envía correos y avisos. Un fallo en los avisos no detiene los correos.
- `send-test-push` envía la prueba desde Configuración → Integraciones.

`send-reminders` importa `packages/loan-interest/src/index.ts` para calcular el mismo saldo que la web y el CLI. Ese archivo no debe importar otros módulos, y si cambia hay que volver a publicar la función.

## Setup inicial (una sola vez)

Desde la raíz del repositorio y en este orden:

1. Genera las claves con `npx web-push generate-vapid-keys`. Guárdalas en un gestor seguro: si cambian, hay que reactivar cada dispositivo.
2. Crea la tabla con `supabase db push`.
3. Guarda las claves en Supabase:

   ```bash
   supabase secrets set VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada>
   ```

4. Publica las funciones. `send-test-push` valida la sesión en su propio código:

   ```bash
   supabase functions deploy send-reminders send-test-push --no-verify-jwt --import-map supabase/functions/deno.json
   ```

5. En Vercel agrega `NEXT_PUBLIC_VAPID_PUBLIC_KEY` con la clave **pública** y vuelve a desplegar. Sin ella, la tarjeta no aparece.

## Errores comunes

| Síntoma                      | Causa                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| No aparece la tarjeta        | Falta `NEXT_PUBLIC_VAPID_PUBLIC_KEY` o no se redesplegó       |
| La prueba no llega a ninguno | Faltan los secrets, o las claves pública y privada no son par |
| Log `Push failed ... 403`    | Las claves cambiaron: desactiva y vuelve a activar            |
