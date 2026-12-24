"""Edit Sound sample reels into a mono PCM bank for offline and Web play.

Only needed when replacing the recordings. Supply a directory of stereo 48 kHz
PCM16 WAVs named rig, module, blast, devices, shutdown, awaken and escape. Requires NumPy.
The release build uses the checked-in bank directly.
"""
import argparse
import base64
import json
import wave
from pathlib import Path

import numpy as np


RATE = 24000
SAMPLES_PER_MS = RATE // 1000
TARGET = Path(__file__).resolve().parents[1] / 'art/arcade/combat-sfx.js'
# Source, cue, in/out in milliseconds, fade-in/out in milliseconds.
CUTS = [
    ('rig', 'gantry', 178, 1530, 12, 190),
    ('rig', 'land', 1655, 2830, 20, 100),
    ('rig', 'snap', 3241, 3850, 3, 48),
    ('rig', 'latch', 4803, 5260, 3, 42),
    ('rig', 'unfold', 6385, 7280, 7, 100),
    ('rig', 'charge', 7350, 7940, 33, 42),
    ('rig', 'thud', 7972, 8500, 6, 52),
    ('module', 'dash', 131, 742, 8, 90),
    ('module', 'shard', 1453, 1820, 2, 40),
    ('module', 'zap', 2856, 3130, 2, 35),
    ('module', 'revive', 5890, 7290, 28, 160),
    ('blast', 'scrap', 0, 473, 3, 45),
    ('blast', 'plate', 1565, 2180, 3, 63),
    ('blast', 'fire', 3144, 3547, 2, 36),
    ('blast', 'detonate', 4720, 5280, 3, 70),
    ('blast', 'wreck', 6353, 7540, 6, 140),
    ('blast', 'relay', 7570, 7910, 2, 32),
    ('devices', 'armed', 0, 947, 2, 38),
    ('devices', 'shield', 1484, 2170, 4, 65),
    ('devices', 'ice', 2992, 3780, 8, 68),
    ('devices', 'activate', 4462, 4920, 3, 46),
    ('shutdown', 'drain', 0, 1095, 5, 85),
    ('awaken', 'spark', 0, 361, 2, 29),
    ('awaken', 'arc', 1274, 2020, 4, 90),
    ('awaken', 'suction', 2578, 3110, 5, 67),
    ('awaken', 'pulse', 3871, 4760, 3, 140),
    ('awaken', 'slash', 5192, 5800, 3, 86),
    ('awaken', 'clasp', 6480, 6990, 3, 65),
    ('awaken', 'vent', 9095, 10190, 4, 132),
    ('escape', 'ascend', 154, 1660, 12, 151),
    ('escape', 'confirm', 2060, 2810, 3, 61),
]


def read_reel(path):
    with wave.open(str(path), 'rb') as recording:
        if recording.getparams()[:3] != (2, 2, RATE * 2):
            raise ValueError(f'Expected stereo 48 kHz PCM16 in {path}')
        stereo = np.frombuffer(recording.readframes(recording.getnframes()), '<i2')
    # Downmix, remove DC and low-pass before decimation.
    mono = stereo.reshape(-1, 2).mean(1)
    kernel = np.hamming(49) * np.sinc(.455 * np.arange(-24, 25))
    return np.convolve(mono - mono.mean(), kernel / kernel.sum(), 'same')[::2]


def cut(reel, start, end, attack, release):
    start, end, attack, release = (ms * SAMPLES_PER_MS for ms in (start, end, attack, release))
    x = reel[start:end].copy()
    if len(x) != end - start:
        raise ValueError('Short reel')
    x[:attack] *= np.linspace(0, 1, attack)
    x[-release:] *= np.linspace(1, 0, release)
    peak = np.max(np.abs(x))
    if peak < 30:
        raise ValueError('Missing cue')
    window = SAMPLES_PER_MS * 40
    rms = np.sqrt(np.mean(x[:len(x) // window * window].reshape(-1, window) ** 2, axis=1)).max()
    x *= min(.87 / peak, .32 / rms)
    return np.rint(x * 32767).astype('<i2').tobytes()


def pack(directory):
    clips, data = {}, bytearray()
    reels = {row[0] for row in CUTS}
    sources = {name: read_reel(directory / (name + '.wav')) for name in reels}
    for name, cue, *span in CUTS:
        pcm = cut(sources[name], *span)
        clips[cue] = [len(data) // 2, len(pcm) // 2]
        data.extend(pcm)
    bank = dict(rate=RATE, clips=clips, pcm=base64.b64encode(data).decode('ascii'))
    TARGET.write_text('// Sound recordings. Repack with tools/pack_combat_sfx.py.\n'
                      'const combatSoundBank=' + json.dumps(bank, separators=(',', ':')) + ';\n',
                      encoding='utf8', newline='\n')
    print(len(clips), 'cues,', len(data), 'bytes of signed 16-bit PCM')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    pack(parser.parse_args().directory)
