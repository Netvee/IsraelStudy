"""Adaptive game soundtrack for Eretz Quest – original music, generated note by note (CC0).

Every option is one song in D at one tempo, with a variation per zone (home, five regions, exam).
All variations share the bar grid, so a player can crossfade between them on a bar line.
Usage: python3 adaptive.py OUTDIR"""
import numpy as np, wave, subprocess, sys, os, json

SR = 32000
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def tv(n): return np.arange(n) / SR
def smooth(x, k): return x if k <= 1 else np.convolve(x, np.ones(k) / k, mode='same')
def fade(x, a=0.003, r=0.03):
    n = len(x); ai = min(n, int(a * SR)); ri = min(n, int(r * SR))
    if ai: x[:ai] *= np.linspace(0, 1, ai)
    if ri: x[-ri:] *= np.linspace(1, 0, ri)
    return x
def adsr(n, a, d, s, r):
    t = tv(n); dur = n / SR
    env = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    return env * np.clip((dur - t) / max(r, 1e-4), 0, 1)
def vib_phase(f, n, depth=0.006, rate=5.5, delay=0.2):
    t = tv(n); ramp = np.clip((t - delay) / 0.3, 0, 1)
    return 2 * np.pi * np.cumsum(f * (1 + depth * ramp * np.sin(2 * np.pi * rate * t))) / SR

# ---------------- instruments (all return mono arrays) ----------------
def pulse(rng, f, dur, duty=0.25, kmax=40, vib=0.006, env=(0.004, 0.15, 0.7, 0.04)):
    n = int(dur * SR); ph = vib_phase(f, n, vib); y = np.zeros(n)
    for k in range(1, min(kmax, int(SR / 2.3 / f)) + 1):
        a = np.sin(np.pi * k * duty) / k
        if abs(a) > 1e-3: y += a * np.sin(k * ph)
    return y * adsr(n, *env) * 0.45

def triangle(rng, f, dur, env=(0.003, 0.3, 0.8, 0.03)):
    n = int(dur * SR); ph = 2 * np.pi * f * tv(n); y = np.zeros(n)
    for i, k in enumerate(range(1, min(15, int(SR / 2.3 / f)) + 1, 2)):
        y += (-1) ** i * np.sin(k * ph) / k ** 2
    return y * adsr(n, *env) * 0.8

def saw(rng, f, dur, kmax=10, env=(0.01, 0.3, 0.6, 0.08), det=(0,)):
    n = int(dur * SR); y = np.zeros(n)
    for dt in det:
        ph = 2 * np.pi * f * (1 + dt) * tv(n) + rng.uniform(0, 6.28)
        for k in range(1, min(kmax, int(SR / 2.3 / f)) + 1): y += np.sin(k * ph) / k
    return y * adsr(n, *env) * 0.35 / len(det) ** 0.5

def strings(rng, freqs, dur):
    y = sum(saw(rng, f, dur, kmax=8, env=(0.6, 1.0, 0.9, 0.6), det=(-0.004, 0.003)) for f in freqs)
    return y * 0.35 / len(freqs) ** 0.5

def choir(rng, freqs, dur):
    n = int(dur * SR); y = np.zeros(n)
    g = lambda x, c, w: np.exp(-((x - c) / w) ** 2)
    for f in freqs:
        for dt in (-0.005, 0.004):
            ph = vib_phase(f * (1 + dt), n, 0.004, 4.8, 0.1)
            for k in range(1, min(24, int(SR / 2.3 / f)) + 1):
                kf = k * f; a = (g(kf, 700, 180) + 0.7 * g(kf, 1150, 220) + 0.25 * g(kf, 2700, 350)) / k ** 0.5
                if a > 0.01: y += a * np.sin(k * ph)
    return y * adsr(n, 0.8, 1, 0.9, 0.7) * 0.25 / len(freqs) ** 0.5

def ks(rng, f, dur, bright=4, decay=0.995, gain=0.8):
    N = max(2, int(SR / f - 0.5)); f0 = SR / (N + 0.5); total = int(dur * SR * f / f0) + 2
    out = np.zeros(total + N + 1); out[:N + 1] = smooth(rng.uniform(-1, 1, N + 1), bright); pos = N + 1
    while pos < total:
        end = min(pos + N, total)
        out[pos:end] = decay * 0.5 * (out[pos - N:end - N] + out[pos - N - 1:end - N - 1]); pos = end
    y = np.interp(np.arange(int(dur * SR)) * (f / f0), np.arange(total), out[:total])
    return fade(y * gain, 0.002, 0.04)

harp = lambda r, f, d: ks(r, f, d + 0.8, bright=3, decay=0.997, gain=0.6)
oud = lambda r, f, d: ks(r, f, d + 0.4, bright=2, decay=0.996, gain=0.7)
pizz = lambda r, f, d: ks(r, f, min(d, 0.5) + 0.2, bright=6, decay=0.985, gain=0.7)
upright = lambda r, f, d: ks(r, f, d + 0.1, bright=12, decay=0.996, gain=1.2)

def flute(rng, f, dur, vib=0.006):
    n = int(dur * SR); ph = vib_phase(f, n, vib, 5.2, 0.25)
    y = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.07 * np.sin(3 * ph)
    br = smooth(smooth(rng.standard_normal(n), 16), 16) * 0.5
    return (y + br) * adsr(n, 0.05, 0.2, 0.85, 0.1) * 0.4

def ocarina(rng, f, dur):
    n = int(dur * SR); ph = vib_phase(f, n, 0.005, 5.0, 0.3)
    return (np.sin(ph) + 0.08 * np.sin(2 * ph)) * adsr(n, 0.03, 0.2, 0.85, 0.08) * 0.45

def band_lead(rng, f, dur):  # soft square + flute: the "hero" voice
    return 0.6 * pulse(rng, f, dur, 0.5, kmax=9, vib=0.007, env=(0.01, 0.2, 0.75, 0.06)) + 0.7 * flute(rng, f, dur)

def bell(rng, f, dur, decay=1.2):
    n = int((dur + decay) * SR); t = tv(n); y = np.zeros(n)
    for ratio, a, dk in [(1, 1, 1), (2, 0.4, 0.6), (2.76, 0.2, 0.4), (5.4, 0.1, 0.2)]:
        y += a * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (decay * dk))
    return fade(y * 0.3, 0.001, 0.05)
celesta = lambda r, f, d: bell(r, f, d, 0.7)
def chip_bell(rng, f, dur):
    return pulse(rng, f, min(dur, 0.3) + 0.2, 0.125, env=(0.001, 0.12, 0.0, 0.05)) * 0.8

def warm_bass(rng, f, dur):
    return saw(rng, f, dur, kmax=6, env=(0.005, 0.25, 0.6, 0.05)) * 1.4

# drums
def kick(rng, amp=1, chip=False):
    n = int(0.35 * SR); t = tv(n); fr = 45 + 110 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.18)
    if chip: y = np.round(y * 6) / 6
    else: y[:60] += rng.uniform(-1, 1, 60) * np.linspace(0.4, 0, 60)
    return y * amp * 0.9
def chipnoise(rng, n, hold):
    return np.repeat(rng.uniform(-1, 1, n // hold + 1), hold)[:n]
def snare(rng, amp=1, chip=False):
    n = int(0.25 * SR); t = tv(n)
    nz = chipnoise(rng, n, 3) if chip else np.diff(rng.standard_normal(n + 1)) * 0.6
    y = nz * np.exp(-t / 0.09) * 0.6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.5
    return y * amp * 0.8
def hat(rng, amp=1, chip=False, open_=False):
    n = int((0.25 if open_ else 0.05) * SR); t = tv(n)
    nz = chipnoise(rng, n, 1) if chip else np.diff(np.diff(rng.standard_normal(n + 2)))
    return nz * np.exp(-t / (0.08 if open_ else 0.015)) * 0.12 * amp
def crash(rng, amp=1, chip=False):
    n = int(1.6 * SR); t = tv(n)
    nz = chipnoise(rng, n, 2) if chip else np.diff(rng.standard_normal(n + 1))
    return nz * np.exp(-t / 0.5) * 0.12 * amp
def tom(rng, amp=1, f=110, chip=False):
    n = int(0.4 * SR); t = tv(n); fr = f + 60 * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.2) * 0.7 * amp
def doum(rng, amp=1, chip=False):
    n = int(0.45 * SR); t = tv(n); fr = 60 + 70 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.25) * 0.9 * amp
def tek(rng, amp=1, chip=False):
    n = int(0.12 * SR); t = tv(n)
    nz = chipnoise(rng, n, 2) if chip else np.diff(rng.standard_normal(n + 1)) * 0.35
    return (nz * np.exp(-t / 0.02) + np.sin(2 * np.pi * 760 * t) * np.exp(-t / 0.025) * 0.5) * 0.6 * amp
def shaker(rng, amp=1, chip=False):
    n = int(0.06 * SR); t = tv(n)
    nz = chipnoise(rng, n, 1) if chip else np.diff(np.diff(rng.standard_normal(n + 2)))
    return nz * (t / 0.01).clip(0, 1) * np.exp(-t / 0.02) * 0.05 * amp
def waves(rng, dur):
    n = int(dur * SR); t = tv(n)
    x = smooth(smooth(rng.standard_normal(n), 12), 12)
    sw = np.sin(np.pi * t / dur) ** 2
    return x * sw * 0.5
DRUMS = dict(k=kick, s=snare, h=hat, oh=lambda r, a=1, chip=False: hat(r, a, chip, True), c=crash,
             t=tom, lt=lambda r, a=1, chip=False: tom(r, a, 80, chip), d=doum, tk=tek, sh=shaker)

# ---------------- mixer ----------------
class Mix:
    def __init__(self, seconds, seed):
        self.n = int(round(seconds * SR)); self.buf = np.zeros((2, self.n + 8 * SR)); self.rng = np.random.default_rng(seed)
    def add(self, sig, at, pan=0.0, gain=1.0, echo=0.0, echo_t=0.0):
        for k in range(4 if echo else 1):
            g = gain * (echo ** k if k else 1); p = pan if k % 2 == 0 else -pan * 0.8 - 0.3 * np.sign(pan or 1)
            i = int(round((at + k * echo_t) * SR)) % self.n
            a = (np.clip(p, -1, 1) + 1) * np.pi / 4; end = min(i + len(sig), self.buf.shape[1])
            self.buf[0, i:end] += sig[:end - i] * np.cos(a) * g; self.buf[1, i:end] += sig[:end - i] * np.sin(a) * g
    def finish(self, wet, rt):
        L = int(rt * SR); t = tv(L); rng = self.rng; out = []
        for ch in range(2):
            ir = smooth(rng.standard_normal(L), 2) * np.exp(-t / (rt / 6.9)); ir[: int(0.015 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
            m = self.buf.shape[1] + L; nfft = 1 << (m - 1).bit_length()
            out.append(np.fft.irfft(np.fft.rfft(self.buf[ch], nfft) * np.fft.rfft(ir, nfft), nfft)[: self.buf.shape[1]])
        mix = self.buf * (1 - wet * 0.4) + np.array(out) * wet
        loop = mix[:, : self.n].copy(); tail = mix[:, self.n:]
        k = min(tail.shape[1], self.n); loop[:, :k] += tail[:, :k]
        loop -= loop.mean(axis=1, keepdims=True)
        loop *= 0.12 / np.sqrt(np.mean(loop ** 2))
        return np.tanh(loop * 1.15) / 1.15

def write_mp3(stereo, path, title):
    wav = path + '.wav'; pcm = (np.clip(stereo, -1, 1).T * 32000).astype(np.int16)
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k',
                    '-metadata', f'title={title}', '-metadata', 'artist=Eretz Quest (original, CC0)', path], check=True)
    os.remove(wav)

# ---------------- harmony & melody ----------------
MODES = dict(ionian=[0, 2, 4, 5, 7, 9, 11], mixo=[0, 2, 4, 5, 7, 9, 10], lydian=[0, 2, 4, 6, 7, 9, 11],
             dorian=[0, 2, 3, 5, 7, 9, 10], phryg=[0, 1, 3, 5, 7, 8, 10], hijaz=[0, 1, 4, 5, 7, 8, 10],
             harm=[0, 2, 3, 5, 7, 8, 11])
def midi_of(scale, root, d):
    o, i = divmod(d, 7); return root + 12 * o + scale[i]
def triad(d): return [d, d + 2, d + 4]

RHY = {
    'even': [[1, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [1, 1, 2]],
    'busy': [[0.5] * 8, [0.5, 0.5, 0.25, 0.25, 0.5, 1, 1], [0.75, 0.75, 0.5, 0.5, 0.5, 1], [0.5, 0.5, 1, 0.5, 0.5, 1]],
    'calm': [[2, 2], [3, 1], [1, 1, 2], [2, 1, 1], [1.5, 0.5, 2]],
    'swing': [[1.5, 0.5, 1, 1], [0.5, 1, 0.5, 2], [1, 0.5, 0.5, 2], [1.5, 1.5, 1]],
}

def nearest_tone(rng, prev, tones, lo, hi, bias=0.0):
    c = [x for x in range(lo, hi + 1) if x % 7 in {t % 7 for t in tones}]
    return min(c, key=lambda x: abs(x - (prev + bias)) + rng.random() * 0.6)

def gen_bar(rng, rhythm, chord, prev, lo, hi, bias=0.0):
    notes, t = [], 0.0
    for r in rhythm:
        if t % 2 == 0: p = nearest_tone(rng, prev, chord, lo, hi, bias)
        else: p = int(np.clip(prev + rng.choice([-1, 1, 1, -1, 2, -2]), lo, hi))
        notes.append([t, p, r]); prev = p; t += r
    return notes, prev

def moved(rng, bar, shift, chord, lo, hi):
    out = []
    for t, p, r in bar:
        q = p + shift
        while q > hi: q -= 7
        while q < lo: q += 7
        if t % 2 == 0: q = nearest_tone(rng, q, chord, lo, hi)
        out.append([t, q, r])
    return out

def melody(rng, chords, style, lo, hi):
    R = RHY[style]; bars = [None] * 16
    def ch(i): return triad(chords[i])
    def shift(a, b):
        d = chords[b] - chords[a]; return min((d, d - 7, d + 7), key=abs)
    r1, r2, r3 = (R[i] for i in rng.choice(len(R), 3, replace=False))
    bars[0], p = gen_bar(rng, r1, ch(0), (lo + hi) // 2, lo, hi)
    bars[1] = moved(rng, bars[0], shift(0, 1), ch(1), lo, hi)
    bars[2], p = gen_bar(rng, r2, ch(2), bars[1][-1][1], lo, hi)
    bars[3] = [[0, nearest_tone(rng, p, ch(3), lo, hi), 2], [2, nearest_tone(rng, p - 1, ch(3), lo, hi), 2]]
    bars[4] = moved(rng, bars[0], shift(0, 4), ch(4), lo, hi); bars[5] = moved(rng, bars[1], shift(1, 5), ch(5), lo, hi)
    bars[6], p = gen_bar(rng, r3, ch(6), bars[5][-1][1], lo, hi)
    bars[7] = [[0, nearest_tone(rng, p, [0, 2, 4], lo, hi), 3], [3, nearest_tone(rng, p, ch(8), lo, hi), 1]]
    b1, b2 = (R[i] for i in rng.choice(len(R), 2, replace=False))
    bars[8], p = gen_bar(rng, b1, ch(8), min(hi, bars[7][-1][1] + 2), lo + 1, hi + 2, bias=1.0)
    bars[9] = moved(rng, bars[8], shift(8, 9), ch(9), lo + 1, hi + 2)
    bars[10], p = gen_bar(rng, b2, ch(10), bars[9][-1][1], lo + 1, hi + 2, bias=0.5)
    bars[11] = [[0, nearest_tone(rng, p, ch(11), lo, hi + 2), 1.5], [1.5, nearest_tone(rng, p - 1, ch(11), lo, hi), 0.5],
                [2, nearest_tone(rng, p - 2, ch(11), lo, hi), 2]]
    bars[12] = moved(rng, bars[0], shift(0, 12), ch(12), lo, hi); bars[13] = moved(rng, bars[1], shift(1, 13), ch(13), lo, hi)
    bars[14], p = gen_bar(rng, r3, ch(14), bars[13][-1][1], lo, hi)
    bars[15] = [[0, nearest_tone(rng, p, [0, 2, 4], lo, hi), 4]]
    return [[i * 4 + t, d, r] for i, bar in enumerate(bars) for t, d, r in bar]

# ---------------- zones ----------------
Z = {
    'main':     dict(mode='ionian', chords=[0, 5, 3, 4, 0, 5, 3, 4, 3, 4, 2, 5, 3, 4, 0, 0], rhythm='even', arp='up8', bass='drive', drums='pop', pad='strings', seed=11),
    'galilee':  dict(mode='mixo',   chords=[0, 6, 3, 0, 0, 6, 3, 4, 3, 0, 6, 3, 3, 6, 0, 0], rhythm='busy', arp='up8', bass='bounce', drums='folk', pad='strings', seed=12, double='color'),
    'coast':    dict(mode='lydian', chords=[0, 1, 5, 4, 0, 1, 2, 5, 1, 1, 0, 0, 5, 4, 1, 0], rhythm='swing', arp='trip', bass='sway', drums='shuffle', pad='strings', seed=13, waves=True, echo=0.3),
    'jerusalem':dict(mode='dorian', chords=[0, 3, 0, 6, 0, 3, 2, 4, 2, 6, 3, 0, 2, 6, 4, 0], rhythm='calm', arp='harp4', bass='half', drums='half', pad='choir', seed=14, bells=True),
    'deadsea':  dict(mode='phryg',  chords=[0, 1, 0, 1, 0, 6, 1, 0, 5, 1, 0, 6, 0, 1, 0, 0], rhythm='calm', arp='sparse', bass='drone', drums='sparse', pad='choir', seed=15, echo=0.45, sparse_lead=True),
    'negev':    dict(mode='hijaz',  chords=[0, 1, 6, 0, 0, 1, 0, 0, 3, 1, 0, 6, 3, 1, 0, 0], rhythm='busy', arp='oud', bass='maqsum', drums='maqsum', pad='strings', seed=16, double='oud'),
    'exam':     dict(mode='harm',   chords=[0, 5, 3, 4, 0, 5, 3, 4, 5, 3, 0, 4, 5, 3, 4, 4], rhythm='busy', arp='16', bass='eighths', drums='boss', pad='strings', seed=17, octave_up=True),
}
ARP = {
    'up8': [(i * 0.5, j, 0.5) for i, j in enumerate([0, 1, 2, 3, 2, 1, 0, 1])],
    'trip': [(i / 3, j, 1 / 3) for i, j in enumerate([0, 1, 2, 3, 2, 1] * 2)],
    'harp4': [(i * 0.5, j, 1.5) for i, j in enumerate([0, 1, 2, 3, 4, 3, 2, 1])],
    'sparse': [(0, 0, 2), (1.5, 2, 1.5), (3, 4, 1)],
    'oud': [(0, 0, 0.5), (1, 1, 0.5), (1.5, 2, 0.5), (2.5, 1, 0.5), (3, 0, 0.5), (3.5, 2, 0.5)],
    '16': [(i * 0.25, j, 0.25) for i, j in enumerate([0, 1, 2, 3] * 4)],
}
BASS = {  # (beat, degree offset from chord root, dur)
    'drive': [(0, 0, 1.5), (1.5, 0, 0.5), (2, 4, 1), (3, 7, 1)],
    'bounce': [(0, 0, 0.75), (1, 4, 0.5), (1.5, 7, 0.5), (2, 0, 0.75), (3, 4, 1)],
    'sway': [(0, 0, 2), (2.5, 4, 1.5)],
    'half': [(0, 0, 2), (2, 4, 2)],
    'drone': [(0, 0, 4)],
    'maqsum': [(0, 0, 1), (1.5, 0, 0.5), (2, 0, 1), (3, 4, 1)],
    'eighths': [(i * 0.5, 7 if i in (3, 7) else 0, 0.5) for i in range(8)],
}
SW = 2 / 3
DR = {  # (beat, kind, velocity)
    'pop': [(0, 'k', 1), (1, 's', 0.9), (2, 'k', 1), (2.5, 'k', 0.7), (3, 's', 0.9)] + [(i * 0.5, 'h', 0.9 if i % 2 else 0.6) for i in range(8)],
    'folk': [(0, 'k', 1), (1.5, 'k', 0.6), (1, 's', 0.7), (2, 'k', 0.9), (3, 's', 0.7)] + [(i * 0.25, 'sh', 1 if i % 2 else 0.5) for i in range(16)],
    'shuffle': [(0, 'k', 0.9), (2, 'k', 0.8), (1, 's', 0.5), (3, 's', 0.6)] + [(b + o, 'h', 0.8 if o else 0.5) for b in range(4) for o in (0, SW)],
    'half': [(0, 'k', 1), (2, 's', 0.9)] + [(b, 'h', 0.6) for b in range(4)],
    'sparse': [(0, 'k', 0.6)] + [(i * 0.5, 'sh', 0.6) for i in range(8)],
    'maqsum': [(0, 'd', 1), (0.5, 'tk', 0.8), (1.5, 'tk', 0.8), (2, 'd', 1), (3, 'tk', 0.8), (3.5, 'tk', 0.4)] + [(i * 0.25, 'sh', 0.6) for i in range(16)],
    'boss': [(b, 'k', 1) for b in range(4)] + [(2.75, 'k', 0.7), (1, 's', 1), (3, 's', 1)] + [(i * 0.25, 'h', 0.9 if i % 2 else 0.5) for i in range(16)],
}

# ---------------- styles ----------------
OPTIONS = {
    'pixel': dict(title='פיקסלים', bpm=128, wet=0.14, rt=1.6, chip=True, lead_oct=1,
                  lead=lambda r, f, d: pulse(r, f, d, 0.25, vib=0.008), color=lambda r, f, d: pulse(r, f, d, 0.125, vib=0.006),
                  oud=lambda r, f, d: pulse(r, f, min(d, 0.4), 0.5, env=(0.002, 0.1, 0.3, 0.05)),
                  arp=lambda r, f, d: pulse(r, f, min(d, 0.3), 0.5, kmax=20, vib=0, env=(0.002, 0.08, 0.25, 0.03)) * 0.55,
                  bass=lambda r, f, d: triangle(r, f, d), bell=chip_bell,
                  pad=lambda r, fs, d, kind: sum(pulse(r, f, d, 0.5, kmax=6, vib=0.003, env=(0.3, 0.5, 0.7, 0.3)) for f in fs) * 0.12),
    'band': dict(title='להקת הרפתקאות', bpm=112, wet=0.24, rt=2.2, chip=False, lead_oct=1,
                 lead=band_lead, color=lambda r, f, d: flute(r, f, d) * 0.9, oud=oud,
                 arp=lambda r, f, d: harp(r, f, d) * 0.55, bass=warm_bass, bell=celesta,
                 pad=lambda r, fs, d, kind: (choir if kind == 'choir' else strings)(r, fs, d)),
    'folk': dict(title='פולק רגוע', bpm=96, wet=0.32, rt=2.8, chip=False, lead_oct=1,
                 lead=ocarina, color=lambda r, f, d: flute(r, f, d) * 0.8, oud=oud,
                 arp=lambda r, f, d: pizz(r, f, d) * 0.6, bass=upright, bell=celesta,
                 pad=lambda r, fs, d, kind: (choir if kind == 'choir' else strings)(r, fs, d) * 0.8),
}

ROOT = 62  # D4
def render_zone(opt, zname):
    O = OPTIONS[opt]; z = Z[zname]; spb = 60 / O['bpm']; L = 16 * 4 * spb
    m = Mix(L, z['seed'] * 7 + len(opt)); r = m.rng; scale = MODES[z['mode']]; chip = O['chip']
    chords = z['chords']
    lo, hi = (0, 9) if z['rhythm'] != 'calm' else (-1, 8)
    mel = melody(np.random.default_rng(z['seed']), chords, z['rhythm'], lo, hi)   # same tune in every style
    lead_root = ROOT + 12 * (O['lead_oct'] - 1) + (12 if z.get('octave_up') else 0)
    echo = z.get('echo', 0); et = spb * 0.75
    for b, d, dur in mel:
        if z.get('sparse_lead') and (b // 16) % 2 == 0: continue
        f = hz(midi_of(scale, lead_root, d))
        m.add(O['lead'](r, f, dur * spb * 0.95 + 0.05), b * spb, -0.1, 0.85, echo, et)
        if z.get('double') and b >= 32:
            inst = O['oud'] if z['double'] == 'oud' else O['color']
            m.add(inst(r, f / (2 if z['double'] == 'oud' else 1), dur * spb * 0.9), b * spb, 0.35, 0.45)
        if z.get('bells') and b % 2 == 0 and b >= 16:
            m.add(O['bell'](r, f * 2, dur * spb), b * spb, 0.3, 0.3)
        if b >= 32 and dur >= 1 and not z.get('sparse_lead'):  # harmony a third below in the second half
            m.add(O['color'](r, hz(midi_of(scale, lead_root, d - 2)), dur * spb * 0.9), b * spb, 0.3, 0.3)
    for bar in range(16):
        t0 = bar * 4 * spb; c = chords[bar]; tones = [c, c + 2, c + 4, c + 7, c + 9]
        for beat, j, dur in ARP[z['arp']]:
            f = hz(midi_of(scale, ROOT - 12, tones[j]))
            inst = O['oud'] if z['arp'] == 'oud' else (O['bell'] if z['arp'] == 'sparse' else O['arp'])
            m.add(inst(r, f, dur * spb), t0 + beat * spb, 0.3 if int(beat * 2) % 2 else -0.3, 0.6, echo * 0.6, et)
        for beat, off, dur in BASS[z['bass']]:
            m.add(O['bass'](r, hz(midi_of(scale, ROOT - 24, c + off)), dur * spb * 0.95), t0 + beat * spb, 0, 0.75)
        if bar % 2 == 0:
            fs = [hz(midi_of(scale, ROOT - 12, x)) for x in (c, c + 2, c + 4)]
            if chords[bar + 1] != c: fs2 = [hz(midi_of(scale, ROOT - 12, x)) for x in triad(chords[bar + 1])]
            else: fs2 = None
            if fs2:
                m.add(O['pad'](r, fs, 4 * spb + 0.4, z['pad']), t0, 0, 0.6)
                m.add(O['pad'](r, fs2, 4 * spb + 0.4, z['pad']), t0 + 4 * spb, 0, 0.6)
            else:
                m.add(O['pad'](r, fs, 8 * spb + 0.4, z['pad']), t0, 0, 0.6)
        for beat, kind, vel in DR[z['drums']]:
            m.add(DRUMS[kind](r, vel * (0.8 + 0.2 * r.random()), chip=chip), t0 + beat * spb, 0.15 if kind in ('h', 'sh', 'tk') else 0, 0.8)
        if z['drums'] == 'boss' and bar % 4 == 0: m.add(crash(r, 1, chip), t0, 0.2, 0.8)
        if z['drums'] == 'half' and bar % 4 == 3:
            for i, b in enumerate((2, 2.5, 3, 3.5)): m.add(DRUMS['t' if i < 2 else 'lt'](r, 0.8, chip=chip), t0 + b * spb, 0, 0.6)
        if z['drums'] == 'sparse' and bar % 2 == 1: m.add(DRUMS['lt'](r, 0.7, chip=chip), t0 + 3 * spb, 0, 0.5)
    if z.get('waves'):
        for k in range(0, 16, 2): m.add(waves(r, 8 * spb), k * 4 * spb, (-0.5, 0.5)[k // 2 % 2], 0.35)
    wet = O['wet'] + (0.15 if zname in ('deadsea', 'jerusalem') else 0)
    return m.finish(wet, O['rt'] + (1 if zname == 'deadsea' else 0)), L

ZONES = ['main', 'galilee', 'coast', 'jerusalem', 'deadsea', 'negev', 'exam']
TOUR = ['main', 'galilee', 'coast', 'jerusalem', 'deadsea', 'negev', 'exam', 'main']
manifest = {}
only = sys.argv[2:] or list(OPTIONS)
for opt in only:
    loops = {}
    for zn in ZONES:
        loop, L = render_zone(opt, zn); loops[zn] = loop
        pad = loop[:, : int(0.5 * SR)]  # extra half second so a looping player never runs off the end
        write_mp3(np.concatenate([loop, pad], axis=1), os.path.join(OUT, f'{opt}-{zn}.mp3'), f'{OPTIONS[opt]["title"]} – {zn}')
    # a pre-rendered "journey": 8 bars per zone, 2-bar equal-power crossfades on the bar line
    bar = L / 16; seg = int(round(8 * bar * SR)); xf = int(round(2 * bar * SR)); n = loops['main'].shape[1]
    total = seg * len(TOUR) + xf; out = np.zeros((2, total))
    for i, zn in enumerate(TOUR):
        start = i * seg; length = seg + xf if i < len(TOUR) - 1 else seg + xf
        idx = (np.arange(start, start + length)) % n
        g = np.ones(length)
        if i > 0: g[:xf] = np.sin(np.linspace(0, np.pi / 2, xf))
        if i < len(TOUR) - 1: g[seg:] = np.cos(np.linspace(0, np.pi / 2, xf))
        else: g[seg:] = np.linspace(1, 0, xf)
        out[:, start:start + length] += loops[zn][:, idx] * g
    write_mp3(out, os.path.join(OUT, f'tour-{opt}.mp3'), f'{OPTIONS[opt]["title"]} – journey')
    manifest[opt] = dict(title=OPTIONS[opt]['title'], bpm=OPTIONS[opt]['bpm'], bars=16, loop=L)
    print(opt, f'loop {L:.2f}s')
json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False)
