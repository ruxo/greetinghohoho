# Greeting: pop-up greeting cards

A small public site where anyone can make a 3D pop-up card for Christmas, New Year, a birthday, congratulations, a thank-you or Songkran, in English or Thai, and send a friend its own link. No sign-in.

## Run it with Docker or Podman

```sh
docker build -t greeting .
mkdir -p /srv/greeting/data
sudo chown 65532:65532 /srv/greeting/data      # the container runs as user 65532
docker run -d --name greeting --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -e BASE_URL=https://some.host \
  -v /srv/greeting/data:/data \
  greeting
```

## The data folder

Everything the site writes goes into the one folder mapped to `/data`:

```
data/
  cards/<guid>.json    one file per card (text, design, language, date)
  photos/<guid>        the card's photo, if it has one
  visitors.json        the visitor counter
  tmp/                 scratch space for safe writes (empty when idle)
```

You can clean up by hand: deleting `cards/<guid>.json` (and `photos/<guid>`) removes that card, and its link shows "card not found". Back up the folder to keep the cards.

## Settings

| Variable | Default | What it does |
|---|---|---|
| `BASE_URL` | taken from the request | Public address, used in link previews (LINE, Facebook).                                         |
| `DATA_DIR` | `/data` in the image | Where cards, photos and the counter are stored. |
| `ADDR` | `:8080` | Listen address. |
| `TRUST_PROXY` | `1` in the image | Trust `X-Forwarded-Proto` / `X-Forwarded-Host` from your reverse proxy. |
| `MAX_PHOTO_BYTES` | `20971520` (20 MB) | Largest photo the server accepts. The browser shrinks photos to 1200 px before upload, so this is rarely hit. |
| `STATS_KEY` | not set | When set, `/stats?key=<STATS_KEY>` shows the visitor counter. When not set, `/stats` doesn't exist. |

