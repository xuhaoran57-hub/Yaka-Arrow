"""Build the offline ZIP and the same static site with content-addressed assets."""

import argparse
import base64
import hashlib
import json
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


def verify(files, prefix, version):
    if not files["参加试玩.txt"].decode("utf-8").splitlines()[0].endswith(" " + version):
        raise ValueError("Mismatched playtest version")
    for name, data in files.items():
        if name.endswith(".html"):
            links = re.findall(r"""\b(?:src|href)=["']([^"']+)["']""", data.decode("utf-8"))
        elif name.endswith(".css"):
            links = re.findall(r"""url\(\s*["']?([^)'"]+)""", data.decode("utf-8"))
        else:
            continue
        for url in links:
            ref = urlsplit(url)
            if ref.scheme or ref.netloc or not ref.path:
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), ref.path))
            if target not in files:
                raise ValueError(f"Missing resource {target} in {name}")
    for cue in ("menu", "outer", "dock", "inner", "final", "boss", "victory", "loss"):
        raw = files[prefix + "art/music/" + cue + ".js"]
        score = json.loads(raw[raw.index(b"{"):raw.rindex(b"}") + 1])
        expected = 4 if cue == "boss" else 1 if cue in ("menu", "victory", "loss") else 3
        if len(score["stems"]) != expected or score["duration"] <= 0 or bool(score["guard"]) != (cue not in ("victory", "loss")):
            raise ValueError("Invalid arrangement " + cue)
        if not all(base64.b64decode(s, validate=True).startswith(b"ID3") for s in score["stems"]):
            raise ValueError("Invalid MP3 " + cue)


def build(server=False):
    assets = {}
    for pattern in ("*.css", "*.js", "favicon.ico", "art/arcade/*", "art/music/*.js", "tests/*.js", "tools/playtest-counts.js"):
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
    version = re.search(rb"const trialBuild='([\d.\-]+)'", assets["playtest-metrics.js"])[1].decode()
    verify(files, prefix, version)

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

    write_archive(DIST / f"whistle-arrow-playtest-{version}.zip", files)
    if server:
        # Keep test harnesses and private collector code outside the public site.
        public = {name: data for name, data in files.items()
                  if not name.startswith(("tests/", prefix + "tests/")) or name == "tests/random-playtest.html"}
        verify(public, prefix, version)
        package = {"site/" + name: data for name, data in public.items()}
        for name in ("playtest-collector.cjs", "summarize-playtests.cjs", "playtest-dashboard.cjs", "playtest-counts.js"):
            package["server/" + name] = (ROOT / "tools" / name).read_bytes()
        schema = re.search(rb"const trialSchema='([\d.\-]+)'", assets["playtest-metrics.js"])[1]
        if b"'X-Playtest-Schema','" + schema + b"'" not in package["server/playtest-collector.cjs"]:
            raise ValueError("Mismatched playtest collector schema")
        package["Caddyfile"] = (ROOT / "tools/Caddyfile").read_bytes().replace(
            b"{$YAKA_ROOT:./dist/site}", b"{$YAKA_ROOT:./site}")
        package["README.md"] = (ROOT / "docs/试玩服务部署.md").read_bytes()
        write_archive(DIST / f"whistle-arrow-playtest-{version}-server.zip", package)


def write_archive(archive, files):
    with tempfile.NamedTemporaryFile(dir=DIST, delete=False) as output:
        with ZipFile(output, "w", ZIP_DEFLATED) as bundle:
            for name, data in files.items():
                entry = ZipInfo(name)
                entry.compress_type = ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, data)
    with ZipFile(output.name) as bundle:
        if bundle.testzip() or any(bundle.read(name) != data for name, data in files.items()):
            raise ValueError("Release archive verification failed")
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
    parser.add_argument("--server", action="store_true", help="also package the site, Node collector and deployment guide")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()
    build(server=args.server)
    if args.serve:
        with ThreadingHTTPServer(("127.0.0.1", args.port), partial(Preview, directory=SITE)) as server:
            print(f"http://127.0.0.1:{server.server_port}/", flush=True)
            server.serve_forever()
