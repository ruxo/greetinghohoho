#!/usr/bin/env python3
"""Build a static, server-less preview of the card maker into .preview/ (used for the claude.ai preview page)."""
import pathlib, re, shutil

root = pathlib.Path(__file__).resolve().parent.parent
web, out = root / "src" / "web", root / ".preview"
shutil.rmtree(out, ignore_errors=True)
for d in ("css", "js", "fonts"):
    shutil.copytree(web / d, out / d)
html = (web / "index.html").read_text(encoding="utf-8")
html = html.replace("{{.Title}}", "Christmas card maker · ทำการ์ดคริสต์มาส")
html = re.sub(r'\s*<meta (name|property)="(description|og:[a-z]+|twitter:card)"[^>]*>', "", html)
html = html.replace('<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n', "")
html = html.replace("</title>", '</title>\n<meta name="claude:search" content="A Christmas pop-up card maker in English and Thai. Pick one of three paper-cut designs, write a message, add a photo and watch the 3D card open on a wooden table at night with falling snow. This preview shows the card your friend would see; saving and share links work on the self-hosted site.">', 1)
html = html.replace('href="/css/', 'href="css/').replace('src="/js/', 'src="js/')
html = html.replace('<script src="js/i18n.js"></script>', '<script>window.GREETING_DEMO = true;</script>\n<script src="js/i18n.js"></script>', 1)
(out / "index.html").write_text(html, encoding="utf-8")
print("built", out)
