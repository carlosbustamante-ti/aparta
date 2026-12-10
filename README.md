# Aparta: citas confirmadas con anticipo CoDi

**Demo en vivo:** https://aparta-o0g4.onrender.com
**Panel del negocio:** https://aparta-o0g4.onrender.com/negocio (contraseña de prueba: `demo1234`)

Proyecto para el **Hackatón México 2026**. Usa CoDi® a través del API de pey.

> Aparta no es un producto oficial de pey, Banco de México ni de los organizadores del hackatón.

---

## El problema

Barberías, estéticas, consultorios y talleres en México pierden dinero todos los días por **citas a las que nadie llega**. El horario se bloquea, el cliente no avisa y el negocio no cobra. Pedir un anticipo resolvería el problema, pero hoy significa mandar una CLABE por WhatsApp, esperar la captura de la transferencia y revisar a mano el banco.

## La solución

Aparta convierte el anticipo en **un solo paso automático**:

1. El negocio comparte su link.
2. El cliente elige servicio, día y hora.
3. Aparta genera un **cobro CoDi** con el API de pey, ya sea **QR** o **notificación push al celular**, y aparta el horario durante 15 minutos.
4. El cliente autoriza el pago en la app de su banco, sin comisiones.
5. Al recibir el **webhook de pey**, la cita **se confirma sola**:
   - la pantalla del cliente cambia en tiempo real;
   - el horario queda bloqueado;
   - el panel del negocio muestra "💸 Anticipo recibido";
   - el cliente recibe su código, un botón para avisar por WhatsApp y otro para agregar la cita a su calendario (.ics).
6. Si el pago no llega a tiempo, el apartado vence y el horario se libera solo.

### Para el negocio (panel `/negocio`)

- **Agenda en vivo** con el estado de cada cita y su pago CoDi.
- **Asistencia y no-shows:** marca *Llegó* o *No llegó*. El indicador "Protegido por no-shows" suma los anticipos que cubrieron citas perdidas, es decir, el dinero que antes se perdía.
- **Recordatorios por WhatsApp:** si el cliente dejó su número, un botón abre WhatsApp con el recordatorio ya escrito.
- **Mi negocio:** el negocio edita su nombre, dirección, WhatsApp, horario, días, minutos de apartado y sus servicios (duración, precio y anticipo) sin tocar código.
- **Conciliación** contra las transacciones de pey.
- **Sesión segura:** inicio de sesión con cookie firmada (HttpOnly), cierre de sesión, expiración a las 12 h, límite de intentos y cambio de contraseña (con hash scrypt).

### Para el cliente

- **Cambiar horario** mientras el pago está pendiente: el lugar se libera para alguien más.
- **Mi cita** (`/mi-cita`): consulta tu cita con tu código `AP-XXXXXX`.
- Si un pago llega tarde y el horario ya se ocupó, la cita queda marcada como **"Pagó sin lugar · reembolsar"**, tanto en el panel como en la página del cliente. Nunca se encima con otra cita.
- **Ayuda** (`/ayuda`), **aviso de privacidad** (`/privacidad`), página 404 y avisos claros cuando no hay conexión.

## Cómo usa CoDi y el API de pey

| Función | Endpoint / evento de pey |
|---|---|
| Cobro por QR, con `metadata.bookingId` y expiración de 15 min | `POST /codi/qr` |
| Cobro por notificación push al celular | `POST /codi/pn` |
| Confirmación en tiempo real | Webhooks `codi.qr.payment_received` y `codi.pn.payment_received`, verificados con firma *Standard Webhooks* (HMAC-SHA256) |
| Respaldo si el webhook se retrasa (sondeo cada 8 s) | `GET /transaction/codi/qr/{idc}` y `GET /transaction/{id}` |
| Conciliación desde el panel del negocio | `GET /transaction/api-key` (paginado) |

Prácticas de robustez:

- **Idempotencia** por `webhook-id`. Un pago duplicado no confirma la cita dos veces.
- **Validación del monto:** si el pago es menor al anticipo, no se confirma.
- **La firma del webhook es obligatoria.** Sin secreto configurado, el servidor rechaza los avisos para que nadie pueda fingir pagos.
- **No se registran en logs** la API key, el secreto del webhook ni la CLABE.

## Modo demo ($0.01 real)

Para que el jurado pruebe el flujo con **dinero real sin gastar**, la variable `DEMO_DEPOSIT=0.01` hace que todos los anticipos cuesten un centavo. La demo pública tiene este modo activo, y la etiqueta "Demo: anticipo $0.01 real" lo indica.

## Stack

- Node.js 20+ y Express
- Interfaz en HTML, CSS y JS sin frameworks, con Server-Sent Events para el tiempo real
- Postgres (`DATABASE_URL`) para que los datos sobrevivan reinicios. Sin `DATABASE_URL`, usa un archivo JSON local
- Desplegado en Render

## Correr localmente

```bash
npm install
cp .env.example .env   # agrega PEY_API_KEY y PEY_WEBHOOK_SECRET
npm start              # http://localhost:3000
```

Sin `PEY_API_KEY`, la app corre en **modo MOCK** con un botón "Simular pago". Ese modo sirve solo para desarrollo.

### Variables de entorno

| Variable | Descripción |
|---|---|
| `PEY_API_KEY` | API key de pey (portal.pey.mx → Desarrollador) |
| `PEY_WEBHOOK_SECRET` | Secreto `whsec_...` del webhook |
| `PEY_BANK_ACCOUNT_ID` | Opcional: id de la cuenta CoDi a la que se deposita |
| `DEMO_DEPOSIT` | Opcional: anticipo fijo para demos (p. ej. `0.01`) |
| `DATABASE_URL` | Opcional: Postgres para persistencia (recomendado en producción) |
| `ADMIN_PASSWORD` | Contraseña inicial del panel `/negocio` (por defecto `demo1234`) |
| `DEMO_LOCK_PASSWORD` | `1` para impedir cambiar la contraseña (demo pública) |
| `SESSION_SECRET` | Opcional: secreto para firmar sesiones (si no, se genera y guarda en la base) |

El webhook se configura en pey apuntando a `https://TU-DOMINIO/webhooks/pey`.

## Estructura

```
server.js          API, webhook, sondeo de respaldo, conciliación, SSE
lib/pey.js         Cliente del API de pey (más un mock para desarrollo)
lib/store.js       Persistencia: Postgres o JSON local
public/index.html  Reserva (cliente)
public/cita.html   Pago CoDi y confirmación en tiempo real
public/negocio.html Panel del negocio
```

## Siguientes pasos

- Envío automático de recordatorios con WhatsApp Business API
- Alta de negocios con su propia cuenta CoDi (`POST /bank-account` + `bankAccountId`)
- Política de reembolso y reprogramación configurable
- Base de datos gestionada para multi-negocio

## Licencia

MIT
