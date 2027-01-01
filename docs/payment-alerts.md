# Avisos de pago desde Gmail

Los correos de BCP, Yape, Interbank y Prexpe llegan a **Transacciones → Por confirmar**. No son movimientos: los reportes solo cuentan lo que el usuario registra.

La lista muestra los 5 más recientes con su hora en Perú; **Ver todos** abre el resto (`COLLAPSED_ALERT_COUNT` en `features/payment-alerts/lib/inbox-settings.ts`). Un pago entre cuentas propias se ignora.

## Arquitectura

- `apps/web/public/integrations/gmail-payment-alerts.gs` corre en la cuenta de Google del usuario cada 10 minutos. Lee los avisos y envía solo los datos del pago.
- `apps/web/public/integrations/appsscript.json` limita el permiso de Gmail a lectura (`gmail.readonly`).
- `POST /api/payment-alerts` recibe los datos con una clave por usuario. Una lista vacía confirma que la conexión funciona.
- `payment_alerts` guarda los avisos. El mismo correo nunca entra dos veces.
- `payment_alert_connections` guarda el hash de la clave, no la clave.

La API usa `SUPABASE_SERVICE_ROLE_KEY`, igual que el calendario.

## Activarlo

1. Aplica la migración con `supabase db push` y publica la web.
2. Entra a Configuración → Integraciones → **Correos de tus bancos** y sigue los pasos.

Solo entran los avisos que llegan después de ejecutar `setup`.

## Errores comunes

- **"Payments not sent, add them by hand":** el banco cambió el formato de ese correo. Registra el pago a mano y ajusta su plantilla en `TEMPLATES`, con una prueba en `gmail-script.test.ts`. Después hay que pegar el script nuevo en Google.
- **"Eskala Cash rejected the key":** se generó otro script o se desconectó. Genera uno nuevo.
- **Un tipo de aviso no aparece:** su asunto no está en `TEMPLATES`, así que se omite sin error.
- **Detenerlo:** ejecuta `stop` en Apps Script.
