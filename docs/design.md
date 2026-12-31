# Greeting: design

A public site where anyone makes a pop-up greeting card and shares it by link.

## Domain model

- **Card**: `id` (GUID), `design`, `lang`, `greeting`, `year` (optional), `to` (optional), `message`, `from`, `photo` (optional, content type), `timeZone`, `writtenAt`.
- **Draft**: what the writer sends: `design`, `lang`, `greeting`, `year`, `to`, `message`, `from`, `timeZone`.
- **Design**: `forest` | `gingerbread` | `tuktuk` | `temple` | `riverfront`.
- **Lang**: `en` | `th`. Decides the card's printed words (cover, "Dear", "From", date format).
- **Greeting**: `christmas` | `new-year` | `birthday` | `congratulations` | `thank-you` | `songkran`. Decides the words on the cover and the lit sign.
- **Year**: four digits, printed after the greeting on the cover and the lit sign exactly as typed. A card without one shows the greeting alone.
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

Multipart forms in, JSON out. Errors are `{"error": code, "fields": {...}}` with codes `invalid`, `bad_form`, `card_too_big`, `photo_too_big`, `photo_type`, `not_found`, `not_allowed`, `internal`.

Every `/api/` call needs a code in the `X-Greeting-Code` header, so that only the website can call the API without effort:

- The code is `<time>.<hash>`: the time in Unix seconds, and the HMAC-SHA-256 in hex of the method, the path and that time, one per line.
- The page and the server hold the same fixed key (`src/web/js/api.js` and `src/apicode.go`). The key is readable in the page, so it is not a secret; a warning beside it says that using it outside the website is not allowed.
- A code lasts 1 minute by the server's clock. The page takes the server's time from the `Date` header of each answer, and sends a refused call once more with the corrected time.
- A call without a valid code gets 403 `not_allowed`, with the same warning in `message`. A refused call's body is read and thrown away.
- The live site's nginx passes a call on only when its whole body has arrived, so the time a photo takes to upload counts towards that minute.
- Pages, card links, photos, `/stats` and `/healthz` need no code.
