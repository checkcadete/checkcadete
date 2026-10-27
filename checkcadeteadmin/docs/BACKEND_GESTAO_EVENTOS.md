# Backend spec — Gestão de Eventos (event management)

Status: proposal / handoff to backend team
Owner (frontend): CheckCadeteAdmin
Related existing modules: `meals`, `events` (Intra-linked), `users`, `storage`

## 1. Context

`checkcadeteadmin` already has a fully working **"Eventos"** section
(`/backoffice/eventos`) backed by the real API (`GET /events`, `/events/:id/users`,
attendance check-in/out, ratings, comments). Those events come **from Intra** —
they only exist for actual 42 students.

There is a **second, separate section — "Gestão de Eventos"**
(`/backoffice/gestao-eventos`) for events the school itself organizes on
campus (hackathons, workshops, town halls, conferences...) where most
attendees are **not** 42 students at all: external visitors, partner
institutions, sponsors, judges, mentors, service providers, etc. This section
today is **100% mocked in the frontend** — no backend exists for it. This
document specifies what to build.

Do not confuse the two: this is not about extending the existing `events`
module, it's a new domain (see §3).

## 2. What exists today (frontend-only, to be replaced)

File: `src/app/backoffice/gestao-eventos/page.tsx` (~2500 lines) +
`src/lib/mock-gestao-eventos.ts` + `src/lib/event-qr-security.ts` +
`src/lib/qrcode.ts`.

Everything below currently lives in React state only (lost on refresh, not
shared between staff members) and must move server-side:

- **Events CRUD**: nome, tipo, descrição, local (espaço no campus), data,
  hora, organizador, estado (`Planeado` / `Ativo` / `Concluído` /
  `Cancelado`). Also "duplicate event".
- **Guests CRUD** per event: nome, email, telefone, instituição, cargo,
  categoria. Categories differ by event type (a "Hackathon" gets
  Organizador/Staff/Mentor/Jurado/Patrocinador/Participante
  Interno/Externo/Equipa; everything else gets
  Visitante/Organizador/Prestador de Serviço/Palestrante/Funcionário).
- **CSV import** of guests (naive client-side comma-split today — needs a
  real parser server-side, see §6.3).
- **QR credential per guest**: a random token, encrypted into a QR payload.
  **Important**: the current implementation has a code comment admitting
  it's insecure —

  > "Esta chave só torna a credencial opaca nesta demonstração
  > client-side. Em produção, a cifra, a decifragem e a validação de
  > utilização devem ser feitas no servidor com uma chave secreta (nunca
  > enviada para o navegador)."
  > (`src/lib/event-qr-security.ts`)

  This must move to the backend. See §6.1.

- **Check-in / check-out** by scanning that QR (camera) or manual selection.
  Rule: **one QR = one entry + one exit per event**; after checkout the
  credential is dead. Re-scanning must be rejected with a clear reason
  (already checked in, already checked out, wrong event, unknown/invalid
  token).
- **Presence dashboard**: counts of presentes / ausentes / na escola
  (checked in, not out) / saídos, filterable table — purely derived from the
  guest list, no new endpoint needed if the guest list already carries
  `checkedInAt`/`checkedOutAt`.
- **Invites ("Convites")**: per guest, a button to send (or resend) the QR
  credential + a confirmation message by **email** and/or **WhatsApp**,
  using two admin-editable templates with placeholders (`{{nome}}`,
  `{{evento}}`, `{{data}}`, `{{hora}}`, `{{local}}`). **Today this button
  does nothing except flip a local boolean** — no message is actually sent.
  This is the main gap this document exists to close.
- **Settings**: event types, campus spaces, category groups, and the two
  message templates — global, not per event.
- **Reports**: PDF exports (participant list, presence, per-institution
  breakdown). These can stay a frontend concern (same pattern as
  `src/lib/reports/*` for meals/events today) as long as the endpoints below
  return the full guest list with timestamps — no dedicated report
  endpoints are required for v1.

## 3. Why a new module, not an extension of `events`

The existing `Event`/`EventAttendance`/`EventRating`/`EventComment` models
key everything off `eventId Int` (Intra's event id) and `userId` (a `User`
row created from an Intra OAuth login). Guests here:

- don't have Intra accounts (many aren't 42 students or even 42 staff),
- need free-text identity fields Intra never gives you (instituição, cargo),
- need per-event categories that don't exist in the Intra data model,
- need a credential that is _only_ valid for a single entry+exit, unlike the
  repeatable check-in/out toggle events already have.

Proposal: a new NestJS module, suggested name **`managed-events`**, with its
own Prisma models, independent of `Event`. Everything below assumes that
name; rename freely to match your conventions, just keep it separate.

## 4. Data model (Prisma)

Add to `prisma/schema.prisma`:

```prisma
enum ManagedEventStatus {
  PLANNED
  ACTIVE
  CONCLUDED
  CANCELLED
}

model ManagedEvent {
  id String @id @default(cuid())

  name        String
  type        String   // free-text, admin-managed list — see ManagedEventSettings
  description String
  location    String   // one of the configured campus spaces
  date        DateTime // combine "data" + "hora" from the UI into one DateTime
  organizer   String
  status      ManagedEventStatus @default(PLANNED)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  guests EventGuest[]

  @@index([status])
  @@index([date])
}

model EventGuest {
  id String @id @default(cuid())

  managedEventId String
  managedEvent   ManagedEvent @relation(fields: [managedEventId], references: [id], onDelete: Cascade)

  name        String
  email       String?
  phone       String?  // E.164 recommended (e.g. +244912345678) — required for WhatsApp invites
  institution String?
  role        String?  // "cargo"
  category    String

  // Credencial QR — ver §6.1. `qrToken` só é válido enquanto `usedAt` for null.
  qrToken   String    @unique
  checkedInAt  DateTime?
  checkedOutAt DateTime?

  emailInviteSentAt    DateTime?
  whatsappInviteSentAt DateTime?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([managedEventId])
  @@index([managedEventId, category])
  @@unique([managedEventId, email]) // avoid duplicate registration by email when present
}

// Singleton row (id always "default") — event types, campus spaces, category
// groups and message templates. Simple key-value/JSON is enough for v1.
model ManagedEventSettings {
  id String @id @default("default")

  eventTypes String[] // e.g. ["Evento Geral", "Hackathon", "Workshop", ...]
  spaces     String[] // e.g. ["Auditório Principal", "Sala B", ...]

  // JSON: [{ label: string, categories: string[] }, ...]
  categoryGroups Json

  emailTemplate    String
  whatsappTemplate String

  updatedAt DateTime @updatedAt
}
```

Notes:

- `qrToken` replaces the client-generated `buildQrToken` — it must be
  generated with `crypto.randomUUID()` or similar server-side, never
  derived from guest data (the current mock derives it from a hash of the
  id, which is guessable).
- Regenerating a QR (§6.1) means issuing a new `qrToken` and clearing
  `checkedInAt`/`checkedOutAt`, invalidating the old one.
- `category` stays a free string (not an enum) because it's admin-editable
  per event type via Settings.

## 5. Module skeleton

Mirror the existing `meals` module layout
(`src/modules/meals/{meals.controller.ts,meals.service.ts,meals.module.ts,dto/*}`):

```
src/modules/managed-events/
  managed-events.module.ts
  managed-events.controller.ts       # events CRUD
  managed-events.service.ts
  guests.controller.ts               # guests CRUD + import + QR + invites
  guests.service.ts
  attendance.controller.ts           # check-in / check-out
  attendance.service.ts
  settings.controller.ts             # GET/PUT settings
  settings.service.ts
  managed-events.mapper.ts
  qr-credential.service.ts           # encrypt/decrypt/validate — see §6.1
  dto/
    create-managed-event.dto.ts
    update-managed-event.dto.ts
    managed-event-query.dto.ts
    create-guest.dto.ts
    update-guest.dto.ts
    guest-query.dto.ts
    import-guests.dto.ts
    checkin-qr.dto.ts
    update-settings.dto.ts
    send-invite.dto.ts
```

All controllers: `@UseGuards(JwtAuthGuard, RolesGuard)`,
`@Roles(Role.ADMIN, Role.STAFF)` on every mutating route (same as
`meals.controller.ts` / `meal-receptions.controller.ts` today). Read routes
can stay ADMIN/STAFF-only too — there is no student-facing side to this
module.

## 6. API endpoints

Pagination shape matches what the frontend already consumes elsewhere:
`{ data: T[], pagination: { page, perPage, total, totalPages } }`.

### 6.1 Events

| Method   | Path                  | Notes                                                                                                   |
| -------- | --------------------- | ------------------------------------------------------------------------------------------------------- |
| `POST`   | `/managed-events`     | Create. Body: name, type, description, location, date (ISO), organizer. `status` defaults to `PLANNED`. |
| `GET`    | `/managed-events`     | Paginated list. Query: `page`, `perPage`, `status?`, `type?`, `search?` (matches name).                 |
| `GET`    | `/managed-events/:id` | Single event.                                                                                           |
| `PATCH`  | `/managed-events/:id` | Partial update, including `status` transitions.                                                         |
| `DELETE` | `/managed-events/:id` | Cascades to guests (`onDelete: Cascade` handles it).                                                    |

No dedicated "duplicate" endpoint needed — the frontend can `GET` then
`POST` with the copied fields.

### 6.2 Guests

| Method   | Path                                                     | Notes                                                                                                                                                                                                                                                  |
| -------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST`   | `/managed-events/:eventId/guests`                        | Create one guest. Server generates `qrToken`.                                                                                                                                                                                                          |
| `GET`    | `/managed-events/:eventId/guests`                        | Paginated list. Query: `page`, `perPage`, `category?`, `search?` (name/email).                                                                                                                                                                         |
| `PATCH`  | `/managed-events/:eventId/guests/:guestId`               | Update guest fields (not check-in state).                                                                                                                                                                                                              |
| `DELETE` | `/managed-events/:eventId/guests/:guestId`               | Remove guest.                                                                                                                                                                                                                                          |
| `POST`   | `/managed-events/:eventId/guests/import`                 | `multipart/form-data`, field `file` (CSV). See §6.3.                                                                                                                                                                                                   |
| `POST`   | `/managed-events/:eventId/guests/:guestId/qr/regenerate` | Issues a new `qrToken`, clears check-in/out. Returns the updated guest.                                                                                                                                                                                |
| `GET`    | `/managed-events/:eventId/guests/:guestId/qr`            | Returns `{ payload: string }` — the encrypted credential string the frontend renders into a QR image client-side (same approach as today, just server-encrypted now). Optionally also support `?format=png` to stream a plain PNG for direct download. |

### 6.3 CSV import

Use a real CSV parser (e.g. `csv-parse` or `papaparse` server-side) instead
of naive `split(",")` — guest names/institutions can contain commas inside
quoted fields. Expected columns (header row optional, case-insensitive
match if present): `nome, email, telefone, instituicao, cargo, categoria`.
Rows missing `categoria` should default to the event's first configured
category for its type. Return a summary: `{ imported: number, skipped:
number, errors: string[] }` so the frontend can show what happened instead
of silently swallowing bad rows (current mock behavior).

### 6.4 Check-in / check-out (QR credential)

This is the security-critical part. **All decryption, validation and
state changes must happen server-side.** The frontend only ever sends the
raw string it scanned from the camera; it must never decrypt or trust QR
contents itself.

| Method | Path                                | Notes                          |
| ------ | ----------------------------------- | ------------------------------ |
| `POST` | `/managed-events/:eventId/checkin`  | Body: `{ qrPayload: string }`. |
| `POST` | `/managed-events/:eventId/checkout` | Body: `{ qrPayload: string }`. |

Server logic for both (mirrors `meal-receptions.service.ts`'s error-mapping
style):

1. Decrypt `qrPayload` with the server-only secret (§6.1 detail below). Fail
   → `400` `{ message: "QR code inválido, ilegível ou não autorizado." }`.
2. Load the guest by the token embedded in the payload. Not found, or
   `guest.managedEventId !== :eventId` → `404`/`409` with a clear message
   ("QR Code pertence a outro evento.").
3. Check-in: if `checkedOutAt` already set → `409` ("já usou a credencial
   para entrada e saída"). If `checkedInAt` already set → `409` ("já fez
   check-in"). Otherwise set `checkedInAt = now()`.
4. Check-out: if `checkedInAt` is null → `409` ("ainda não fez check-in").
   If `checkedOutAt` already set → `409` (same "already used" message).
   Otherwise set `checkedOutAt = now()`.
5. Return the updated guest (name, category, timestamps) so the frontend
   can show "✅ {name} — entrada registada."

**Credential encryption**: use a symmetric cipher (AES-256-GCM, matching
what the frontend prototype already assumed) with a secret that lives only
in backend env vars — e.g. reuse the existing pattern from
`intra-token-cipher.service.ts` (`INTRA_TOKEN_ENCRYPTION_KEY`) for a new
`EVENT_QR_ENCRYPTION_KEY`. Payload to encrypt: `{ guestId, managedEventId,
qrToken, issuedAt }` — verify `qrToken` still matches the guest's current
token (this is what makes "regenerate" invalidate the old QR without an
extra "used" flag).

### 6.5 Invites — email & WhatsApp

This is the actual point of this document: today nothing is sent, it's a
UI-only checkbox.

| Method | Path                                              | Notes                                                                                       |
| ------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `POST` | `/managed-events/:eventId/guests/:guestId/invite` | Body: `{ channel: "email" \| "whatsapp" }`. Idempotent — also used for "reenviar" (resend). |

Server flow:

1. Load guest + event + current settings (templates).
2. Render the configured template (`emailTemplate` or `whatsappTemplate`)
   substituting `{{nome}}`, `{{evento}}`, `{{data}}`, `{{hora}}`,
   `{{local}}` from the guest/event.
3. Render the guest's current QR credential as a PNG (server-side, using
   the `qrcode` npm package — same library the frontend already uses in
   `src/lib/qrcode.ts`, just run in Node instead of the browser; the
   42-logo overlay is cosmetic and can be skipped server-side to avoid
   pulling in `canvas` as a native dependency — the frontend's own
   "Ver QR"/download flow already renders the branded version for on-screen
   use).
4. Dispatch:
   - `channel: "email"` → send an email with the rendered text + the QR PNG
     as an attachment. See §7.
   - `channel: "whatsapp"` → send via **Evolution API**: a text message,
     then a media message with the QR image and caption. See §8.
5. On success, set `emailInviteSentAt`/`whatsappInviteSentAt = now()` and
   return the updated guest. On failure, return a `502`/`503` with a
   message the frontend can surface (don't silently mark it as sent).
6. Missing contact info: if `channel: "whatsapp"` and the guest has no
   `phone`, or `channel: "email"` and no `email`, return `400` — don't
   attempt to send.

Reliability note: sending can be slow or flaky (WhatsApp especially).
Recommend queuing the actual dispatch (e.g. BullMQ, already common in
NestJS stacks) so the HTTP request returns quickly and retries happen in
the background, with the guest record updated once the job succeeds. For
a v1 without a queue, a synchronous call with a generous timeout is
acceptable — just document it as a known limitation.

Bulk send: consider also allowing `POST
/managed-events/:eventId/guests/invite-all` with the same body, applied
to every guest missing that channel's `*InviteSentAt` — the current UI
sends one-by-one per row, but staff will want "send to everyone" once this
is real.

### 6.6 Settings

| Method  | Path                       | Notes                                                                                            |
| ------- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET`   | `/managed-events/settings` | Returns the singleton row (creates it with sane defaults on first read if missing).              |
| `PATCH` | `/managed-events/settings` | Partial update of `eventTypes`, `spaces`, `categoryGroups`, `emailTemplate`, `whatsappTemplate`. |

## 7. Email integration

No email sending exists anywhere in the API today. Recommend:

- A small `NotificationsModule` (or `MailModule`) wrapping either SMTP via
  `nodemailer` directly, or a transactional provider (Resend, SendGrid,
  Postmark — pick whichever the org already has an account with; Resend is
  the simplest to wire up if there's no existing preference).
- Env vars: `MAIL_FROM`, plus provider-specific ones (e.g. `RESEND_API_KEY`,
  or `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`).
- Keep the sending function generic (`sendMail({ to, subject, text, attachments
})`) so the guest-invite flow doesn't need to know which provider is
  behind it.

## 8. WhatsApp integration — Evolution API

[Evolution API](https://github.com/EvolutionAPI/evolution-api) is a
self-hosted REST wrapper around WhatsApp Web (Baileys). Recommended over
the official WhatsApp Business Cloud API here because it needs no Meta
business verification to get started and the school can self-host it
alongside the rest of the stack (it has an official Docker image).

### 8.1 Setup (ops, one-time)

1. Deploy the Evolution API Docker image (with its own Postgres/Redis, or
   share infra — see their docs) somewhere reachable from the backend.
2. Create an instance (a "connection slot") and pair it by scanning a QR
   code with the school's WhatsApp number (has to be a real phone number
   with WhatsApp installed, dedicated to this — don't reuse someone's
   personal number for this in production):
   `POST {EVOLUTION_API_URL}/instance/create` → returns instance name +
   pairing QR. Scan once via `GET
{EVOLUTION_API_URL}/instance/connect/{instance}`. After pairing, check
   `GET {EVOLUTION_API_URL}/instance/connectionState/{instance}` is
   `"open"`.
3. Note the instance's API key (either global or per-instance, depending on
   how Evolution API is configured) — this is `apikey` header on every
   call.

### 8.2 Backend integration

New module, mirroring `integrations/intra`:

```
src/modules/integrations/evolution/
  evolution.module.ts
  evolution.service.ts
  evolution.client.ts
  evolution.types.ts
```

Env vars:

```
EVOLUTION_API_URL=https://evolution.example.com
EVOLUTION_API_KEY=...
EVOLUTION_INSTANCE_NAME=checkcadete
```

Sending flow used by §6.5 (`channel: "whatsapp"`):

```
POST {EVOLUTION_API_URL}/message/sendMedia/{EVOLUTION_INSTANCE_NAME}
headers: { apikey: EVOLUTION_API_KEY }
body: {
  number: "244912345678",       // guest.phone, digits only, country code, no "+"
  mediatype: "image",
  media: "<base64 or public URL of the QR PNG>",
  caption: "<rendered whatsappTemplate text>",
  fileName: "credencial.png"
}
```

Normalize `guest.phone` before sending: strip spaces/`+`/formatting,
require a country code (reject/flag numbers that don't look like `+244...`
at data-entry time in the DTO, `@Matches(/^\+?[1-9]\d{7,14}$/)`).

Failure modes to handle explicitly (Evolution API returns descriptive
errors for these):

- instance disconnected (`connectionState !== "open"`) — surface a clear
  "WhatsApp not connected" error rather than a generic 500, so ops knows to
  re-pair the instance.
- number not registered on WhatsApp.
- rate limiting — Evolution API / WhatsApp itself will throttle bulk
  sending; this is the main reason to prefer the queued approach from §6.5
  for the "invite all" bulk endpoint (send with a delay between messages,
  a few seconds, to avoid the number getting flagged/banned for spam-like
  behavior).

### 8.3 What NOT to do

- Don't call Evolution API directly from the frontend — `EVOLUTION_API_KEY`
  must never reach the browser. All sending goes through the endpoints in
  §6.5.
- Don't reuse the WhatsApp number connected to Evolution API for anything
  else that could get it banned (mass unsolicited messages, adding random
  contacts, etc.) — this is a real account subject to WhatsApp's ToS, not
  an official Business API sandbox.

## 9. Environment variables summary

```
# QR credential encryption (new)
EVENT_QR_ENCRYPTION_KEY=

# Email (new — pick one provider)
MAIL_FROM=
RESEND_API_KEY=
# or SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS

# WhatsApp via Evolution API (new)
EVOLUTION_API_URL=
EVOLUTION_API_KEY=
EVOLUTION_INSTANCE_NAME=
```

## 10. Suggested rollout order

1. Prisma models + migration (§4).
2. Events CRUD + Guests CRUD + Settings (§6.1, 6.2, 6.6) — unblocks the
   frontend to stop using mock state for the parts that don't need
   messaging yet.
3. QR credential service + check-in/check-out (§6.1, 6.4) — the security
   fix is the highest-priority item since the current design (client-side
   key) is explicitly flagged as unsafe in its own code comments.
4. CSV import (§6.3).
5. Email sending (§7) + invite endpoint for `channel: "email"`.
6. Evolution API integration (§8) + invite endpoint for `channel:
"whatsapp"`, then bulk "invite all" (§6.5).

## 11. Open questions for backend to decide

- Which email provider to standardize on (Resend vs. existing institutional
  SMTP)?
- Where does Evolution API get hosted, and who owns the WhatsApp number
  used to send from?
- Should guest de-duplication be stricter than "same email within the same
  event" (e.g. also check phone)?
- Retention: do cancelled/concluded events' guest data (PII: email, phone)
  need a retention/deletion policy?
