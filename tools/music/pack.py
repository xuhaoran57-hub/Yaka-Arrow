"""Render the album, then generate per-scene scripts for HTTP and file://."""
import argparse
import base64
import json
import subprocess
import tempfile
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[1] / 'art' / 'music'
RATE = 32000
GUARD = 0.18  # five MPEG-1 frames on either side of the loop


def package(encoder, target, track_id, title, once):
    master = target / (title + '.wav')
    with wave.open(str(master)) as source:
        seconds = source.getnframes() / source.getframerate()
    ff = [encoder, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y']
    subprocess.run(ff + ['-i', master, '-codec:a', 'libmp3lame', '-b:a', '192k',
                        '-metadata', 'album=哨箭 · 寂静轨道', '-metadata', 'title=' + title[3:],
                        '-metadata', 'track=' + str(int(title[:2])), target / (title + '.mp3')], check=True)
    split = not once and track_id != 'menu'
    sources = sorted((target / '分轨' / title).glob('*.wav')) if split else [master]
    if len(sources) != (4 if track_id == 'boss' else 3 if split else 1):
        raise ValueError('Missing or extra stems for ' + title)
    encoded = []
    for i, path in enumerate(sources):
        with wave.open(str(path)) as source:
            frames = source.getnframes()
            if (source.getframerate(), source.getsampwidth(), source.getnchannels(), frames) != (
                    48000, 2, 2, round(seconds * 48000)):
                raise ValueError('Invalid or misaligned input ' + str(path))
            pcm = source.readframes(frames)
        if not once:
            pad = round(GUARD * 48000) * 4
            pcm = pcm[-pad:] + pcm + pcm[:pad]
        channels, kbps = [(2, 96), (1, 64), (2, 80), (1, 48)][i] if split else (2, 112)
        # Use a seekable output so the encoder writes its delay/padding into the Xing tag.
        with tempfile.TemporaryDirectory(dir=target) as tmp:
            output = Path(tmp) / 'audio.mp3'
            subprocess.run(ff + ['-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'pipe:0',
                            '-codec:a', 'libmp3lame', '-ar', str(RATE), '-ac', str(channels),
                            '-b:a', f'{kbps}k', '-write_xing', '1', output], input=pcm, check=True)
            encoded.append(base64.b64encode(output.read_bytes()).decode('ascii'))
    payload = dict(duration=seconds, guard=0 if once else GUARD, stems=encoded)
    js = 'document.currentScript.receiveScore?.(' + json.dumps(payload, indent=1) + ');\n'
    (ASSETS / (track_id + '.js')).write_bytes(js.encode('ascii'))
    print(f'{title}   {seconds:g}s   {len(sources)} stems   {len(js) / 1024:.0f} KiB', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--skip-render', action='store_true')
    args = parser.parse_args()
    target = args.output.resolve()
    target.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)
    catalog = json.loads(subprocess.check_output(
        ['node', '-p', "JSON.stringify(require('./曲目.cjs'))"], cwd=HERE))
    for cue, spec in catalog.items():
        if not args.skip_render:
            subprocess.run(['node', HERE / '导出.cjs', cue, target], check=True)
        package(args.ffmpeg, target, cue, spec['title'], spec.get('once', False))
    guide = subprocess.check_output(['node', HERE / '串听.cjs', target])
    subprocess.run([args.ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', 'pipe:0',
                    '-codec:a', 'libmp3lame', '-b:a', '192k', '-metadata', 'title=寂静轨道 · 动态配乐串听',
                    target / '动态配乐串听.mp3'], input=guide, check=True)


if __name__ == '__main__':
    main()
