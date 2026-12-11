"""Build the offline ZIP and the same static site with content-addressed assets."""

import argparse
import hashlib
import os
import posixpath
import re
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SITE = DIST / "site"
IMMUTABLE = "public, max-age=31536000, immutable"


def build():
    assets = {}
    for pattern in ("*.css", "*.js", "favicon.ico", "art/arcade/*", "tests/*.js"):
        for path in ROOT.glob(pattern):
            if path.is_file():
                assets[path.relative_to(ROOT).as_posix()] = path.read_bytes()

    digest = hashlib.sha256()
    for name, data in sorted(assets.items()):
        digest.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
    prefix = "releases/" + digest.hexdigest()[:20] + "/"
    files = {prefix + name: data for name, data in assets.items()}
    files["favicon.ico"] = assets["favicon.ico"]
    for page in [ROOT / "index.html", *sorted((ROOT / "tests").glob("*.html"))]:
        page_name = page.relative_to(ROOT).as_posix()
        directory = posixpath.dirname(page_name) or "."

        def rewrite(match):
            attribute, quote, value = match.groups()
            target = posixpath.normpath(posixpath.join(directory, value))
            if target not in assets:
                return match.group()
            return attribute + "=" + quote + posixpath.relpath(prefix + target, directory) + quote

        markup = re.sub(r"""\b(src|href)=(["'])([^"']+)\2""", rewrite, page.read_text(encoding="utf-8"))
        files[page_name] = markup.encode("utf-8")
    files["参加试玩.txt"] = (ROOT / "参加试玩.txt").read_bytes()

    # Complete the new asset tree before switching any entry page. Old tabs keep their asset URLs.
    for name, data in files.items():
        target = SITE / name
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.read_bytes() == data:
            continue
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as output:
            output.write(data)
        os.chmod(output.name, 0o644)
        os.replace(output.name, target)

    version = re.search(rb"const trialBuild='([\d.\-]+)'", assets["playtest-metrics.js"])[1].decode()
    archive = DIST / f"whistle-arrow-playtest-{version}.zip"
    with tempfile.NamedTemporaryFile(dir=DIST, delete=False) as output:
        with ZipFile(output, "w", ZIP_DEFLATED) as bundle:
            for name, data in files.items():
                entry = ZipInfo(name)
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, data)
    os.chmod(output.name, 0o644)
    os.replace(output.name, archive)
    print(archive, flush=True)


class Preview(SimpleHTTPRequestHandler):
    def do_HEAD(self):
        if urlsplit(self.path).path == "/api/playtest":
            self.send_response(204)
            self.end_headers()
            return
        super().do_HEAD()

    def send_response(self, code, message=None):
        self.status_code = code
        super().send_response(code, message)

    def end_headers(self):
        versioned = re.match(r"^/releases/[a-f0-9]{20}/", urlsplit(self.path).path)
        cache = IMMUTABLE if versioned and self.status_code in (200, 304) else "no-cache"
        self.send_header("Cache-Control", cache)
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serve", action="store_true", help="preview the build on localhost")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()
    build()
    if args.serve:
        with ThreadingHTTPServer(("127.0.0.1", args.port), partial(Preview, directory=SITE)) as server:
            print(f"http://127.0.0.1:{server.server_port}/", flush=True)
            server.serve_forever()
