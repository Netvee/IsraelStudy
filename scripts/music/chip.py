# Chiptune ("pixel") orchestration of A New Path: same notes, old-console voices.
SPB = 60 / 124
ECHO, ECHO_T, REVERB = 0.32, 0.75, (0.10, 1.2)      # dotted-eighth echo on the lead, a small room

def p25(r, f, d): return pulse(r, f, d, 0.25, kmax=30, vib=0.007, env=(0.003, 0.2, 0.8, 0.03))
def p125(r, f, d): return pulse(r, f, d, 0.125, kmax=30, vib=0.006, env=(0.003, 0.2, 0.75, 0.03)) * 0.9
def p50(r, f, d): return pulse(r, f, d, 0.5, kmax=25, vib=0.006, env=(0.003, 0.25, 0.7, 0.03)) * 0.8
def blip(r, f, d): return pulse(r, f, min(d, 0.25) + 0.05, 0.5, kmax=25, vib=0, env=(0.001, 0.07, 0.15, 0.02)) * 0.75
def chip_chord(r, freqs, dur):
    """The 8-bit way to play a chord: one voice cycling its notes every 32nd note."""
    n = int(dur * SR); seg = max(1, int(SPB / 8 * SR))
    waves = [pulse(r, f * 2, dur, 0.25, kmax=18, vib=0, env=(0.001, 1, 1, 0.005)) for f in freqs]
    idx = (np.arange(n) // seg) % len(freqs); y = np.zeros(n)
    for i, w in enumerate(waves): y += np.where(idx == i, w[:n], 0)
    return y * adsr(n, 0.01, 0.4, 0.65, 0.08) * 0.42

INST.update(hero=p25, flute=p125, strings=p50, bells=chip_bell, cello=lambda r, f, d: triangle(r, f, d) * 0.9)
harp = lambda r, f, d: blip(r, f * 2, d)
pizz = lambda r, f, d: blip(r, f * 2, d)
strum = lambda r, fs, d: sum(blip(r, f, d) for f in fs) / len(fs) ** 0.5 * 0.8
warm_bass = lambda r, f, d: triangle(r, f, d, env=(0.002, 0.2, 0.9, 0.02)) * 1.25
strings = lambda r, fs, d: chip_chord(r, fs, d)
choir = lambda r, fs, d: chip_chord(r, fs, d) * 0.9

_k, _s, _c, _t = kick, snare, crash, tom
DRUMS = dict(DRUMS)
DRUMS.update(k=lambda r, a=1, chip=False: _k(r, a, True), s=lambda r, a=1, chip=False: _s(r, a, True),
             t=lambda r, a=1, chip=False: _t(r, a, 150, True), lt=lambda r, a=1, chip=False: _t(r, a, 100, True),
             sh=lambda r, a=1, chip=False: shaker(r, a * 1.3, True))
crash = lambda r, a=1, chip=False: _c(r, a * 0.8, True)
soft_hat = lambda r, a=1, chip=False, open_=False: hat(r, a * 0.7, True, open_)
soft_snare = lambda r, a=1, chip=False: _s(r, a * 0.7, True)
def hclap(r, amp=1, chip=False):
    n = int(0.12 * SR); t = tv(n)
    return chipnoise(r, n, 4) * np.exp(-t / 0.035) * 0.22 * amp

SONGS['theme-1-new-path-8bit'] = (124, theme1b, 303)
