# Greeting: design

A public site where anyone makes a pop-up Christmas card and shares it by link.

## Domain model

- **Card**: `id` (GUID), `design`, `lang`, `to` (optional), `message`, `from`, `photo` (optional, content type), `timeZone`, `writtenAt`, edit-token hash, `createdAt`, `updatedAt`.
- **Draft**: what the writer sends: `design`, `lang`, `to`, `message`, `from`, `timeZone`.
- **Design**: `forest` | `gingerbread` | `tuktuk` | `temple`.
- **Lang**: `en` | `th`. Decides the card's printed words (cover, "Dear", "From", date format).
- **PublicCard**: a card as a friend sees it: no token hash.
- **VisitStats**: total views, total visitors, and both per day (Bangkok date).

Rules:
- A draft needs a known design, a known language, a message and a sender name. Nothing else is limited.
- A card's id is a random version 4 GUID.
- Only the holder of a card's edit token can change or delete it.
- `writtenAt` is set when the card is saved (created or edited); it is shown in the writer's `timeZone`. An unknown zone becomes Asia/Bangkok.

## Use cases

| Use case | Input | Result |
|---|---|---|
| Make a card | Draft + optional photo | Card, edit token, share link |
| Open a card | GUID | PublicCard (page with share-preview tags) |
| Edit a card | GUID, edit token, Draft, photo change | Updated card, same link |
| Delete a card | GUID, edit token | Card and photo gone |
| Count a visit | page load (maker or card page) | VisitStats updated |
| See visitor counts | stats key, or the file on disk | VisitStats |

## Ports

Driving (HTTP):
- `POST /api/cards`, `GET /api/cards/{id}`, `PUT /api/cards/{id}`, `DELETE /api/cards/{id}`
- `GET /` (maker), `GET /c/{id}` (card page), `GET /p/{id}` (photo), `GET /stats?key=`, `GET /healthz`

Driven:
- **CardStore**: `Get`, `Save`, `Delete`, `PutPhoto`, `OpenPhoto`, `DeletePhoto`. One implementation: files under the data folder (`cards/<id>.json`, `photos/<id>`), written atomically.
- **Visits**: counter kept in memory, saved to `visitors.json` every 30 s and on shutdown.

## API

Multipart forms in, JSON out. Errors are `{"error": code, "fields": {...}}` with codes `invalid`, `photo_too_big`, `photo_type`, `not_owner`, `not_found`, `internal`. The edit token is a Bearer token, returned once at creation; the server keeps only its SHA-256 hash.
