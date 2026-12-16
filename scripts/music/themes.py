"""Background music of Eretz Quest – original compositions, every note written here (CC0).

The app uses four chiptune themes (public/audio/music/):
    theme-1-new-path-8bit          -> a-new-path.mp3              (home, review, atlas)
    chip-a-hills-of-galilee        -> hills-of-galilee.mp3        (Galilee/Golan and coast lessons)
    chip-b-temple-of-the-ancients  -> temple-of-the-ancients.mp3  (Jerusalem, Judea & Samaria, Dead Sea, Negev)
    chip-c-turbo-trail             -> turbo-trail.mp3             (exam)

Usage (needs numpy and ffmpeg):
    python3 scripts/music/themes.py OUTDIR theme-1-new-path-8bit chip-a-hills-of-galilee ...
Instruments and the mixer come from synth.py; theme1b.py, chip.py and chip3.py hold the scores.
Each file is one seamless loop plus half a second of its own start (see setMusicZone in src/lib/audio.ts)."""
import sys, os, re
import numpy as np
from fractions import Fraction
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'synth.py')).read()
exec(src.split('# ---------------- harmony & melody')[0])   # instruments, Mix, write_mp3, SR, OUT

# ---------------- notation ----------------
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def pitch(tok):
    m = re.fullmatch(r'([A-G])(#|b)?(-?\d)', tok)
    return NOTE[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0) + 12 * (int(m[3]) + 1)
def parse_mel(s, bars):
    out, t = [], 0.0
    parts = [b.split() for b in s.split('|')]
    assert len(parts) == bars, (len(parts), bars, s[:40])
    for i, bar in enumerate(parts):
        bt = 0.0
        for tok in bar:
            n, d = tok.split(':'); d = float(Fraction(d))
            if n != 'r': out.append((t + bt, pitch(n), d))
            bt += d
        assert abs(bt - 4) < 1e-6, f'bar {i + 1} has {bt} beats: {bar}'
        t += 4
    return out
def chord_tones(sym):
    m = re.fullmatch(r'([A-G])(#|b)?(m|dim)?', sym)
    r = NOTE[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)
    third = 3 if m[3] in ('m', 'dim') else 4; fifth = 6 if m[3] == 'dim' else 7
    return r, [0, third, fifth]
def parse_chords(s):
    out = []
    for i, bar in enumerate(s.split('|')):
        syms = bar.split(); d = 4 / len(syms)
        for k, sym in enumerate(syms): out.append((i * 4 + k * d, d, sym))
    return out

# ---------------- extra voices ----------------
def string_lead(rng, f, dur):
    n = int(dur * SR); ph = vib_phase(f, n, 0.006, 5.3, 0.25); y = np.zeros(n)
    for k in range(1, min(9, int(SR / 2.3 / f)) + 1): y += np.sin(k * ph) / k
    return y * adsr(n, 0.09, 0.4, 0.85, 0.15) * 0.3
def cello(rng, f, dur):
    return string_lead(rng, f, dur) * 1.1
def ney(rng, f, dur): return flute(rng, f, dur, vib=0.009) * 1.1
def soft_hat(rng, amp=1, chip=False, open_=False):
    n = int((0.22 if open_ else 0.045) * SR); t = tv(n)
    nz = smooth(np.diff(rng.standard_normal(n + 1)), 2)      # rounder than raw white noise
    return nz * np.exp(-t / (0.07 if open_ else 0.012)) * 0.07 * amp
def soft_snare(rng, amp=1, chip=False):
    n = int(0.16 * SR); t = tv(n)
    nz = smooth(np.diff(rng.standard_normal(n + 1)), 4) * 0.8
    return (nz * np.exp(-t / 0.05) * 0.5 + np.sin(2 * np.pi * 200 * t) * np.exp(-t / 0.04) * 0.45) * amp * 0.7
def hclap(rng, amp=1, chip=False):
    n = int(0.22 * SR); t = tv(n); env = np.zeros(n)
    for o, d in ((0, 0.006), (0.010, 0.006), (0.021, 0.07)):
        env += (t >= o) * np.exp(-(t - o).clip(0) / d)
    return smooth(np.diff(rng.standard_normal(n + 1)), 3) * env * 0.16 * amp
def strum(rng, freqs, dur):
    return sum(ks(rng, f, dur + 0.15, bright=2, decay=0.986, gain=0.5) for f in freqs) / len(freqs) ** 0.5
INST = dict(flute=flute, hero=band_lead, strings=string_lead, bells=celesta, oud=oud, ney=ney, cello=cello,
            harp=lambda r, f, d: harp(r, f, d))

# ---------------- arranger ----------------
def render_song(name, bpm, sections, seed):
    spb = 60 / bpm; total_beats = sum(s['bars'] * 4 for s in sections)
    m = Mix(total_beats * spb, seed); r = m.rng
    t_beats = 0
    for si, S in enumerate(sections):
        key = S.get('key', 0); bars = S['bars']; T0 = t_beats * spb; g0 = S.get('gain', 1.0)
        def G(b):  # dynamics, optionally ramping across the section
            g1 = S.get('gain_to', g0); return g0 + (g1 - g0) * b / (bars * 4)
        chords = parse_chords(S['chords'])
        # ---- melody, doubles and harmony
        if S.get('mel'):
            mel = parse_mel(S['mel'], bars)
            for b, p, d in mel:
                p += key; f = hz(p); at = T0 + b * spb; dur = d * spb
                m.add(INST[S['lead']](r, f, dur * 0.97 + 0.04), at, -0.12, 0.9 * G(b), ECHO, ECHO_T * spb)
                if S.get('octave'): m.add(INST[S['octave']](r, f * 2, dur * 0.95), at, 0.25, 0.32 * G(b))
                if S.get('dbl'): m.add(INST[S['dbl']](r, f / 2 if S['dbl'] in ('oud', 'cello') else f, dur * 0.95), at, 0.3, 0.45 * G(b))
                if S.get('harm') and d >= 0.5:
                    cr = next(c for c in reversed(chords) if c[0] <= b + 1e-6)
                    root, iv = chord_tones(cr[2]); tones = [root + key + x + 12 * o for o in range(3, 7) for x in iv]
                    below = [q for q in tones if 3 <= p - q <= 9]
                    if below:
                        q = min(below, key=lambda q: abs(p - q - 4))
                        m.add(INST[S['harm']](r, hz(q), dur * 0.95), at, 0.35, 0.38 * G(b))
        # ---- chords: pad, arpeggio, bass
        for b, d, sym in chords:
            root, iv = chord_tones(sym); root += key
            base = 50 + ((root - 50) % 12)                       # chord root between D3 and C#4
            tones = [base + x for x in iv] + [base + 12]
            at = T0 + b * spb; dur = d * spb; gb = G(b)
            if S.get('pad'):
                pad_f = [hz(x) for x in (base, base + iv[1], base + iv[2])]
                m.add((choir if S['pad'] == 'choir' else strings)(r, pad_f, dur + 0.5), at, 0, 0.5 * gb)
            arp = S.get('arp')
            if arp == 'harp8':
                for i, j in enumerate([0, 1, 2, 3, 2, 1, 0, 1][: int(d * 2)]):
                    m.add(harp(r, hz(tones[j]), 0.5 * spb) * 0.55, at + i * 0.5 * spb, 0.3 if i % 2 else -0.3, 0.6 * gb)
            elif arp == 'harpq':
                for i, j in enumerate([0, 2, 3, 2][: int(d)]):
                    m.add(harp(r, hz(tones[j]), spb) * 0.55, at + i * spb, -0.25, 0.6 * gb)
            elif arp == 'pizz16':
                for i in range(int(d * 4)):
                    j = [0, 1, 2, 3][i % 4]; up = 12 if (b + i / 4) >= bars * 2 else 0
                    m.add(pizz(r, hz(tones[j] + up), 0.25 * spb) * 0.55, at + i * 0.25 * spb, 0.3 if i % 2 else -0.3, 0.55 * gb)
            elif arp == 'oud8':
                for i, j in enumerate([0, None, 1, 2, None, 1, 0, 2][: int(d * 2)]):
                    if j is not None: m.add(oud(r, hz(tones[j]), 0.5 * spb) * 0.7, at + i * 0.5 * spb, 0.3, 0.55 * gb)
            if S.get('stabs'):
                sf = [hz(base + 12 + x) for x in iv]
                for k in range(int(d)):
                    m.add(strum(r, sf, 0.35 * spb), at + (k + 0.5) * spb + 0.01 * r.random(), 0.35, 0.5 * gb)
            if arp == 'trip':
                for i, j in enumerate([0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1][: int(round(d * 3))]):
                    m.add(harp(r, hz(tones[j]), spb / 3), at + i * spb / 3, 0.3 if i % 2 else -0.3, 0.5 * gb)
            elif arp == 'chip16':
                for i in range(int(d * 4)):
                    m.add(harp(r, hz(tones[[0, 2, 1, 3][i % 4]]), 0.25 * spb), at + i * 0.25 * spb, 0.3 if i % 2 else -0.3, 0.45 * gb)
            elif arp == 'slowq':
                for i in range(int(d)):
                    m.add(harp(r, hz(tones[[0, 2, 1, 3][i % 4]]), spb), at + i * spb, -0.3 if i % 2 else 0.3, 0.45 * gb, 0.4, 0.75 * spb)
            bs = S.get('bass'); bf = lambda semis: hz(base - 12 + semis)
            if bs == 'whole': m.add(warm_bass(r, bf(0), dur * 0.98), at, 0, 0.7 * gb)
            elif bs == 'half':
                for k in range(int(d // 2)): m.add(warm_bass(r, bf(0 if k == 0 else iv[2]), 2 * spb * 0.95), at + 2 * k * spb, 0, 0.7 * gb)
                if d < 2: m.add(warm_bass(r, bf(0), dur * 0.95), at, 0, 0.7 * gb)
            elif bs == 'drive':
                pat = [(0, 0, 1.5), (1.5, 0, 0.5), (2, iv[2], 1), (3, 12, 1)]
                for pb, sm, pd in pat:
                    if pb < d: m.add(warm_bass(r, bf(sm), min(pd, d - pb) * spb * 0.95), at + pb * spb, 0, 0.75 * gb)
            elif bs == 'jig':
                for k in range(int(d)): m.add(warm_bass(r, bf(0 if k % 2 == 0 else iv[2]), spb * 2 / 3), at + k * spb, 0, 0.72 * gb)
                for k in range(int(d)):
                    if k % 2 == 1: m.add(warm_bass(r, bf(iv[2] - 12 + 12), spb / 3 * 0.9), at + (k + 2 / 3) * spb, 0, 0.5 * gb)
            elif bs == 'riff':
                for i, sm in enumerate([0, 0, 1, 0, 4, 0, 1, 0, 0, 0, 1, 0, 7, 6, 4, 1][: int(d * 4)]):
                    if i % 2 == 0 or sm != 0: m.add(warm_bass(r, bf(sm), 0.25 * spb * 1.6), at + i * 0.25 * spb, 0, 0.72 * gb)
            elif bs == 'oct8':
                for i in range(int(d * 2)): m.add(warm_bass(r, bf(12 if i % 2 else 0), 0.5 * spb * 0.85), at + i * 0.5 * spb, 0, 0.72 * gb)
            elif bs == 'eighths':
                for i in range(int(d * 2)): m.add(warm_bass(r, bf(12 if i % 4 == 3 else 0), 0.5 * spb * 0.9), at + i * 0.5 * spb, 0, 0.7 * gb)
        # ---- drums
        ds = S.get('drums')
        for bar in range(bars):
            at = T0 + bar * 4 * spb; gb = G(bar * 4); last = bar == bars - 1
            hits = []
            if ds == 'shaker': hits = [(i * 0.5, 'sh', 0.6 if i % 2 else 0.35) for i in range(8)]
            elif ds == 'light': hits = [(0, 'k', 0.8), (2, 'k', 0.6), (3, 's', 0.35)] + [(i * 0.5, 'sh', 0.7 if i % 2 else 0.4) for i in range(8)]
            elif ds in ('pop', 'full'):
                hits = [(0, 'k', 1), (1, 's', 0.8), (2, 'k', 0.9), (2.5, 'k', 0.6), (3, 's', 0.8)] + [(i * 0.5, 'hh', 0.8 if i % 2 else 0.5) for i in range(8)]
                if ds == 'full': hits += [(3.5, 'ohh', 0.6)] + [(i * 0.5 + 0.25, 'hh', 0.3) for i in range(8)]
            elif ds == 'half': hits = [(0, 'k', 0.9), (2, 's', 0.8)] + [(i, 'hh', 0.5) for i in range(4)]
            elif ds == 'build':
                step = 0.5 if bar < bars / 2 else 0.25
                hits = [(i, 'k', 0.8) for i in range(4)] + [(i * step, 'sn', (0.15 + 0.45 * (bar * 4 + i * step) / (bars * 4))) for i in range(int(4 / step))]
            elif ds in ('darbuka', 'darbuka_kit'):
                hits = [(0, 'd', 1), (0.5, 'tk', 0.7), (1.5, 'tk', 0.7), (2, 'd', 0.9), (3, 'tk', 0.8), (3.5, 'tk', 0.4)] + [(i * 0.5 + 0.25, 'sh', 0.3) for i in range(8)]
                if bar % 2: hits += [(2.75, 'tk', 0.3), (1.25, 'tk', 0.3)]
                if ds == 'darbuka_kit': hits += [(0, 'k', 0.8), (2, 'k', 0.7), (1, 's', 0.5), (3, 's', 0.6)]
            if ds == 'jig':
                hits = [(0, 'k', 0.9), (2, 'k', 0.7), (1, 'sn', 0.7), (3, 'sn', 0.8)] + [(i / 3, 'hh', 0.7 if i % 3 == 0 else 0.35) for i in range(12)]
            elif ds == 'tribal':
                hits = [(0, 'k', 1), (1.5, 'k', 0.6), (2.75, 'k', 0.5), (2, 's', 0.6), (0.5, 't', 0.4), (3, 'lt', 0.6), (3.5, 't', 0.4)] + [(i * 0.5, 'sh', 0.5) for i in range(8)]
            elif ds == 'drive':
                hits = [(i, 'k', 1) for i in range(4)] + [(1, 's', 0.9), (3, 's', 0.9)] + [(i + 0.5, 'ohh', 0.6) for i in range(4)] + [(i * 0.25, 'hh', 0.35) for i in range(16) if i % 2]
            if last and S.get('fill') and ds not in (None, 'shaker', 'build'):
                hits = [h for h in hits if h[0] < 2] + [(2, 't', 0.8), (2.5, 't', 0.7), (3, 'lt', 0.8), (3.5, 'lt', 0.9)]
            for hb, kind, vel in hits:
                fn = soft_snare if kind == 'sn' else soft_hat if kind == 'hh' else (lambda rr, a, chip=False: soft_hat(rr, a, open_=True)) if kind == 'ohh' else DRUMS[kind]
                m.add(fn(r, vel * (0.85 + 0.15 * r.random())), at + hb * spb, 0.2 if kind in ('hh', 'ohh', 'sh', 'tk') else 0, 0.8 * gb)
        if S.get('claps'):
            for bar in range(bars):
                for cb in (1, 3): m.add(hclap(r, 0.9 + 0.1 * r.random()), T0 + (bar * 4 + cb) * spb, -0.2, 0.75 * G(bar * 4))
        if S.get('crash'): m.add(crash(r, 0.8), T0, 0.25, 0.6 * g0)
        t_beats += bars * 4
    print(f'{name}: {int(total_beats * spb // 60)}:{total_beats * spb % 60:02.0f} min, {sum(s["bars"] for s in sections)} bars')
    loop = m.finish(*REVERB)
    write_mp3(np.concatenate([loop, loop[:, : int(0.5 * SR)]], axis=1), os.path.join(OUT, name + '.mp3'), name)
    return sections

# =====================================================================
# Theme 1 – "Ha-Masa" (The Journey): heroic, D major, 112 BPM
# =====================================================================
A_CH = 'D | Bm | G | A | D | Bm | Em A | D'
A_MEL = ('A4:1 D5:1 E5:0.5 F#5:0.5 A5:1 | F#5:1.5 E5:0.5 D5:1 B4:1 | D5:1 G5:1 F#5:0.5 E5:0.5 D5:1 | E5:3 r:0.5 A4:0.5 |'
         ' D5:1 F#5:1 A5:1.5 B5:0.5 | A5:1 F#5:1 D5:1 F#5:1 | G5:1 F#5:0.5 E5:0.5 E5:1 C#5:1 | D5:3 r:1')
B_CH = 'G | A | F#m | Bm | Em | A | G | A'
B_MEL = ('B5:2 A5:1 G5:1 | A5:2 E5:1 C#5:1 | F#5:1.5 E5:0.5 F#5:1 A5:1 | B5:3 r:1 |'
         ' G5:1.5 F#5:0.5 E5:1 B4:1 | C#5:1 E5:1 A5:2 | B5:1 A5:1 G5:1 F#5:1 | E5:2 C#5:1 A4:1')
BR_CH = 'Bm | G | D | A | Bm | G | Em | F#'
BR_MEL = ('F#4:1 B4:1 C#5:0.5 D5:0.5 F#5:1 | D5:3 r:1 | A4:1 D5:1 E5:0.5 F#5:0.5 A5:1 | E5:3 r:1 |'
          ' F#5:1 D5:1 B4:1 D5:1 | B4:2 G4:2 | E5:1 G5:1 B5:1 G5:1 | A#5:2 F#5:2')
theme1 = [
    dict(bars=4, chords='D | G | D | A', mel='A4:1 D5:1 E5:0.5 F#5:0.5 A5:1 | r:4 | A4:1 D5:1 E5:0.5 F#5:0.5 A5:1 | E5:2 C#5:2',
         lead='bells', arp='harp8', bass='whole', pad='strings', gain=0.7),
    dict(bars=8, chords=A_CH, mel=A_MEL, lead='flute', arp='harp8', bass='half', pad='strings', drums='light', gain=0.8, fill=True),
    dict(bars=8, chords=A_CH, mel=A_MEL, lead='hero', harm='cello', arp='harp8', bass='drive', pad='strings', drums='pop', gain=0.95, fill=True, crash=True),
    dict(bars=8, chords=B_CH, mel=B_MEL, lead='hero', octave='bells', arp='harpq', bass='half', pad='choir', drums='pop', gain=0.95, fill=True),
    dict(bars=8, chords=A_CH, mel=A_MEL, lead='hero', octave='flute', harm='strings', arp='harp8', bass='drive', pad='strings', drums='full', gain=1.05, fill=True, crash=True),
    dict(bars=8, chords=BR_CH, mel=BR_MEL, lead='bells', dbl='flute', arp='harpq', bass='whole', pad='choir', drums='shaker', gain=0.62),
    dict(bars=4, chords='G | A | G | A', mel=None, arp='pizz16', bass='eighths', pad='strings', drums='build', gain=0.7, gain_to=1.0),
    dict(bars=8, key=2, chords=A_CH, mel=A_MEL, lead='hero', octave='flute', harm='strings', arp='harp8', bass='drive', pad='strings', drums='full', gain=1.1, fill=True, crash=True),
    dict(bars=8, key=2, chords=B_CH, mel=B_MEL, lead='strings', octave='flute', harm='cello', arp='harp8', bass='drive', pad='choir', drums='pop', gain=1.0, fill=True),
    dict(bars=4, chords='E | D | G | A', mel='B5:4 | A5:4 | G5:2 B5:2 | A5:2 E5:1 C#5:1', lead='strings', octave='bells', arp='harpq', bass='whole', pad='choir', drums='half', gain=0.85, fill=True),
]

# =====================================================================
# Theme 2 – "Darkhei ha-Midbar" (Desert Roads): D Hijaz, 100 BPM
# =====================================================================
H_CH = 'D | Eb | Cm | D | D | Gm | Eb D | D'
H_MEL = ('D5:1 Eb5:0.5 F#5:0.5 G5:1 A5:1 | Bb5:1.5 A5:0.5 G5:1 Eb5:1 | G5:1 F#5:0.5 Eb5:0.5 C5:1 Eb5:1 | D5:3 r:0.5 A4:0.5 |'
         ' D5:1 F#5:1 A5:1.5 Bb5:0.5 | A5:1 G5:1 D5:1 Bb4:1 | G5:1 Eb5:1 F#5:1 Eb5:0.5 D5:0.5 | D5:3 r:1')
H_B_CH = 'Gm | C | F | Bb | Gm | A | Bb | A'
H_B_MEL = ('D6:2 C6:1 Bb5:1 | C6:2 G5:1 E5:1 | F5:1.5 G5:0.5 A5:1 C6:1 | D6:3 r:1 |'
           ' Bb5:1.5 A5:0.5 G5:1 D5:1 | E5:1 C#5:1 A4:2 | D5:1 F5:1 Bb5:1 A5:1 | A5:2 E5:1 C#5:1')
H_BR_CH = 'D | Eb | D | Eb | Cm | Eb | D | D'
H_BR_MEL = ('D4:0.5 Eb4:0.5 F#4:0.5 G4:0.5 A4:1 G4:0.5 F#4:0.5 | Eb4:2 r:2 | A4:0.5 Bb4:0.5 A4:0.5 G4:0.5 F#4:1 G4:0.5 F#4:0.5 | Eb4:2 D4:2 |'
            ' C5:1 Bb4:0.5 A4:0.5 G4:1 Eb4:1 | G4:2 F#4:1 Eb4:1 | D4:4 | r:4')
theme2 = [
    dict(bars=4, chords='D | Eb | D | D', mel='A4:1 Bb4:0.5 A4:0.5 G4:1 F#4:1 | G4:2 Eb4:2 | F#4:1 G4:0.5 F#4:0.5 Eb4:1 D4:1 | D4:2 r:2',
         lead='oud', pad='strings', bass='whole', gain=0.7),
    dict(bars=8, chords=H_CH, mel=H_MEL, lead='ney', arp='oud8', bass='half', pad='strings', drums='darbuka', gain=0.8, fill=True),
    dict(bars=8, chords=H_CH, mel=H_MEL, lead='ney', dbl='oud', harm='cello', arp='oud8', bass='drive', pad='strings', drums='darbuka_kit', gain=0.95, fill=True, crash=True),
    dict(bars=8, chords=H_B_CH, mel=H_B_MEL, lead='strings', octave='bells', arp='harp8', bass='half', pad='choir', drums='darbuka_kit', gain=0.95, fill=True),
    dict(bars=8, chords=H_CH, mel=H_MEL, lead='hero', octave='ney', harm='strings', arp='oud8', bass='drive', pad='strings', drums='darbuka_kit', gain=1.05, fill=True, crash=True),
    dict(bars=8, chords=H_BR_CH, mel=H_BR_MEL, lead='oud', pad='choir', bass='whole', drums='darbuka', gain=0.62),
    dict(bars=4, chords='D | D | Eb | D', mel=None, arp='pizz16', bass='eighths', pad='strings', drums='build', gain=0.7, gain_to=1.0),
    dict(bars=8, key=2, chords=H_CH, mel=H_MEL, lead='hero', octave='ney', harm='strings', arp='oud8', bass='drive', pad='strings', drums='darbuka_kit', gain=1.1, fill=True, crash=True),
    dict(bars=8, key=2, chords=H_B_CH, mel=H_B_MEL, lead='strings', octave='ney', harm='cello', arp='harp8', bass='drive', pad='choir', drums='darbuka_kit', gain=1.0, fill=True),
    dict(bars=4, chords='E | Eb | D | D', mel='B5:4 | Bb5:2 G5:2 | A5:2 F#5:1 Eb5:1 | D5:4', lead='strings', octave='bells', bass='whole', pad='choir', drums='darbuka', gain=0.85, fill=True),
]

SONGS = {}
ECHO, ECHO_T, REVERB = 0.0, 0.0, (0.24, 2.4)
SONGS['theme-1-the-journey'] = (112, theme1, 101)
SONGS['theme-2-desert-roads'] = (100, theme2, 202)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'theme1b.py')).read())
SONG_FX = {}
if any(a.endswith('-8bit') or a.startswith('chip-') for a in sys.argv[2:]):
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chip.py')).read())
if any(a.startswith('chip-') for a in sys.argv[2:]):
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chip3.py')).read())
for nm in (sys.argv[2:] or SONGS):
    bpm_, sec_, seed_ = SONGS[nm]; SPB = 60 / bpm_
    if nm in SONG_FX: ECHO, ECHO_T, REVERB = SONG_FX[nm]
    render_song(nm, bpm_, sec_, seed_)
