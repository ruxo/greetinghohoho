# Greeting: design

A public site where anyone makes a pop-up Christmas card and shares it by link.

## Domain model

- **Card**: `id` (GUID), `design`, `lang`, `greeting`, `to` (optional), `message`, `from`, `photo` (optional, content type), `timeZone`, `writtenAt`.
- **Draft**: what the writer sends: `design`, `lang`, `greeting`, `to`, `message`, `from`, `timeZone`.
- **Design**: `forest` | `gingerbread` | `tuktuk` | `temple` | `riverfront`.
- **Lang**: `en` | `th`. Decides the card's printed words (cover, "Dear", "From", date format).
- **Greeting**: `christmas` | `new-year`. Decides the words on the cover and the lit sign.
- **PublicCard**: a card as a friend sees it.
- **VisitStats**: total views, total visitors, and both per day (Bangkok date).

Rules:
- A draft needs a known design, a known language, a known greeting, a message and a sender name. A blank greeting becomes `christmas`.
- A photo is JPEG, PNG or WebP, up to 20 MB (`MAX_PHOTO_BYTES`). The whole card, photo and text together, may be 64 KB more than that.
- A card's id is a random version 4 GUID.
- `writtenAt` is set when the card is created; it is shown in the writer's `timeZone`. An unknown zone becomes Asia/Bangkok.

## Use cases

| Use case | Input | Result |
|---|---|---|
| Make a card | Draft + optional photo | Card, share link |
| Open a card | GUID | PublicCard (page with share-preview tags) |
| Count a visit | page load (maker or card page) | VisitStats updated |
| See visitor counts | stats key, or the file on disk | VisitStats |

## Ports

Driving (HTTP):
- `POST /api/cards`, `GET /api/cards/{id}`, `GET /api/config` (photo limit and designs)
- `GET /` (maker), `GET /c/{id}` (card page), `GET /p/{id}` (photo), `GET /stats?key=`, `GET /healthz`

Driven:
- **CardStore**: `Get`, `Save`, `PutPhoto`, `OpenPhoto`. One implementation: files under the data folder (`cards/<id>.json`, `photos/<id>`), written atomically.
- **Visits**: counter kept in memory, saved to `visitors.json` every 30 s and on shutdown.

## API

Multipart forms in, JSON out. Errors are `{"error": code, "fields": {...}}` with codes `invalid`, `bad_form`, `card_too_big`, `photo_too_big`, `photo_type`, `not_found`, `internal`.
