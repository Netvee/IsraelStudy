# Three more chiptune themes, each different in metre, key, tempo, mood and sound.
INST.update(
    tri=lambda r, f, d: triangle(r, f, d, env=(0.004, 0.3, 0.85, 0.04)) * 0.9,
    p25=p25, p125=p125, p50=p50,
    sq=lambda r, f, d: pulse(r, f, d, 0.5, kmax=30, vib=0.004, env=(0.002, 0.12, 0.65, 0.02)) * 0.85,
)

# ------------------------------------------------------------------ A: Hills of Galilee (12/8 jig, G major)
JA_CH = 'G | C | G | D | G | C | Em D | G'
JA = ('D5:2/3 B4:1/3 D5:2/3 G5:1/3 B5:2/3 A5:1/3 G5:2/3 D5:1/3 | E5:2/3 G5:1/3 C6:2/3 G5:1/3 E5:2/3 C5:1/3 E5:2/3 G5:1/3 |'
      ' D5:2/3 B4:1/3 D5:2/3 G5:1/3 B5:1 A5:2/3 G5:1/3 | A5:2/3 F#5:1/3 D5:2/3 F#5:1/3 A5:2 |'
      ' D5:2/3 B4:1/3 D5:2/3 G5:1/3 B5:2/3 A5:1/3 G5:2/3 D5:1/3 | E5:2/3 G5:1/3 C6:2/3 E6:1/3 D6:2/3 C6:1/3 B5:2/3 A5:1/3 |'
      ' G5:2/3 B5:1/3 E6:1 F#5:2/3 A5:1/3 D6:1 | G5:1 D5:2/3 B4:1/3 G4:2')
JB_CH = 'Em | C | G | D | Em | C | Am D | G'
JB = ('B5:1 G5:2/3 E5:1/3 B4:2 | C5:2/3 E5:1/3 G5:2/3 C6:1/3 E6:2 | D6:1 B5:2/3 G5:1/3 D5:2 | F#5:2/3 A5:1/3 D6:2/3 C6:1/3 A5:2 |'
      ' B5:2/3 C6:1/3 B5:2/3 A5:1/3 G5:2/3 A5:1/3 B5:1 | E6:1 C6:2/3 G5:1/3 E5:2 | A5:2/3 C6:1/3 E6:1 D6:2/3 C6:1/3 A5:2/3 F#5:1/3 | G5:2 r:1 D5:1')
JBR_CH = 'Em | Bm | C | G | Am | Em | Am | D'
JBR = 'E5:2 G5:1 B5:1 | F#5:3 r:1 | E5:1 G5:1 C6:2 | B5:3 r:1 | A5:1 C6:1 E6:2 | B5:2 G5:2 | C6:1 B5:1 A5:1 G5:1 | F#5:2 A5:2'
hills = [
    dict(bars=4, chords='G | C | G | D', mel='D5:2/3 B4:1/3 D5:2/3 G5:1/3 B5:2 | r:4 | D5:2/3 B4:1/3 D5:2/3 G5:1/3 B5:1 A5:1 | A5:2 r:2',
         lead='tri', arp='trip', bass='whole', gain=0.7),
    dict(bars=8, chords=JA_CH, mel=JA, lead='tri', arp='trip', bass='jig', drums='shaker', gain=0.78),
    dict(bars=8, chords=JA_CH, mel=JA, lead='p125', octave='tri', arp='trip', bass='jig', pad='strings', drums='jig', gain=0.95, fill=True, crash=True),
    dict(bars=8, chords=JB_CH, mel=JB, lead='p125', harm='tri', arp='trip', bass='jig', drums='jig', gain=0.92, fill=True),
    dict(bars=8, chords=JA_CH, mel=JA, lead='p25', octave='p125', harm='tri', arp='trip', bass='jig', pad='strings', drums='jig', gain=1.05, fill=True, crash=True),
    dict(bars=8, chords=JBR_CH, mel=JBR, lead='tri', arp='trip', bass='whole', pad='choir', drums='shaker', gain=0.62),
    dict(bars=4, chords='C | D | C | D', mel=None, arp='chip16', bass='jig', pad='strings', drums='build', gain=0.72, gain_to=1.0),
    dict(bars=8, key=2, chords=JA_CH, mel=JA, lead='p25', octave='p125', harm='tri', arp='trip', bass='jig', pad='strings', drums='jig', gain=1.1, fill=True, crash=True),
    dict(bars=8, key=2, chords=JB_CH, mel=JB, lead='p125', harm='p50', arp='trip', bass='jig', pad='choir', drums='jig', gain=1.0, fill=True),
    dict(bars=4, chords='A | C | D | D', mel='E6:4 | E6:2 C6:2 | D6:2 A5:2 | F#5:2 D5:2', lead='p125', arp='trip', bass='whole', pad='choir', drums='shaker', gain=0.8),
]

# ------------------------------------------------------------------ B: Temple of the Ancients (A Hijaz, 96 BPM)
TA_CH = 'A | Bb | Gm | A | A | Bb | Dm Bb | A'
TA = ('A4:1 C#5:0.5 D5:0.5 E5:1.5 r:0.5 | F5:1 E5:0.5 D5:0.5 Bb4:2 | D5:0.5 Bb4:0.5 G4:1 Bb4:0.5 C#5:0.5 D5:1 | E5:3 r:1 |'
      ' A5:1 G5:0.5 F5:0.5 E5:1 C#5:1 | D5:1 F5:1 Bb5:1.5 A5:0.5 | A5:1 F5:1 F5:0.5 E5:0.5 D5:1 | C#5:1 Bb4:0.5 C#5:0.5 A4:2')
TB_CH = 'C | G | Am | F | C | G | F | E'
TB = ('E5:1 G5:1 C6:1.5 B5:0.5 | D6:2 B5:1 G5:1 | A5:1 C6:1 E6:1.5 D6:0.5 | C6:3 r:1 |'
      ' E6:1 D6:0.5 C6:0.5 G5:1 E5:1 | D5:1 G5:1 B5:2 | A5:1 C6:1 F6:1 E6:0.5 D6:0.5 | E6:2 G#5:1 B5:1')
TBR_CH = 'A | Bb | A | Bb | Gm | A | Bb | A'
TBR = 'A4:2 E5:2 | F5:2 D5:2 | C#5:2 A4:2 | Bb4:4 | G4:2 Bb4:2 | C#5:2 E5:2 | F5:2 E5:1 D5:1 | C#5:4'
temple = [
    dict(bars=4, chords='A | A | Bb | A', mel='r:4 | E5:2 F5:2 | E5:1 D5:1 C#5:2 | A4:4', lead='tri', pad='choir', bass='whole', gain=0.65),
    dict(bars=8, chords='A | A | Bb | A | A | A | Gm | A', mel=None, arp='slowq', bass='riff', drums='tribal', gain=0.8, fill=True),
    dict(bars=8, chords=TA_CH, mel=TA, lead='p25', arp='slowq', bass='riff', drums='tribal', gain=0.88, fill=True),
    dict(bars=8, chords=TA_CH, mel=TA, lead='p25', octave='p125', harm='tri', arp='slowq', bass='riff', pad='choir', drums='tribal', gain=0.98, fill=True, crash=True),
    dict(bars=8, chords=TB_CH, mel=TB, lead='p50', harm='tri', arp='chip16', bass='half', pad='strings', drums='half', gain=0.95, fill=True),
    dict(bars=8, chords=TBR_CH, mel=TBR, lead='tri', arp='slowq', bass='whole', pad='choir', drums='shaker', gain=0.6),
    dict(bars=4, chords='A | Bb | A | Bb', mel=None, arp='chip16', bass='riff', drums='build', gain=0.72, gain_to=1.0),
    dict(bars=8, chords=TA_CH, mel=TA, lead='sq', octave='p125', harm='p25', arp='chip16', bass='riff', pad='choir', drums='tribal', gain=1.08, fill=True, crash=True),
    dict(bars=4, chords='A | Bb | A | A', mel='A5:4 | Bb5:2 F5:2 | E5:4 | A4:4', lead='p25', arp='slowq', bass='riff', pad='choir', drums='tribal', gain=0.8),
]

# ------------------------------------------------------------------ C: Turbo Trail (F mixolydian rock, 150 BPM)
RA_CH = 'F | Eb | Bb | C | F | Eb | Bb C | F'
RA = ('F5:0.5 F5:0.25 A5:0.25 C6:0.5 A5:0.5 F5:0.5 G5:0.5 A5:1 | G5:0.5 G5:0.25 Bb5:0.25 Eb6:0.75 D6:0.25 C6:0.5 Bb5:0.5 G5:1 |'
      ' F5:0.5 D5:0.5 F5:0.5 Bb5:0.75 A5:0.25 Bb5:0.5 C6:0.5 D6:0.5 | C6:1.5 G5:0.5 E5:1 C5:1 |'
      ' F5:0.5 F5:0.25 A5:0.25 C6:0.5 A5:0.5 F5:0.5 G5:0.5 A5:1 | G5:0.5 Bb5:0.5 Eb6:0.5 G6:0.5 F6:0.5 Eb6:0.5 D6:0.5 C6:0.5 |'
      ' D6:0.5 Bb5:0.5 F5:0.5 D6:0.5 E6:0.5 C6:0.5 G5:0.5 E6:0.5 | F6:1.5 C6:0.5 A5:0.5 F5:0.5 r:1')
RB_CH = 'Dm | Bb | F | C | Dm | Bb | Gm | C'
RB = ('A5:2 D6:1 C6:1 | Bb5:2 F5:1 D5:1 | C6:1.5 A5:0.5 F5:1 A5:1 | G5:3 r:1 |'
      ' A5:1 D6:1 F6:1.5 E6:0.5 | D6:2 Bb5:1 F5:1 | G5:1 Bb5:1 D6:1 C6:0.5 Bb5:0.5 | C6:2 E5:1 G5:1')
RC_CH = 'Bb | C | Am | Dm | Bb | C | Eb | C'
RC = ('D6:0.25 D6:0.25 r:0.5 D6:0.25 D6:0.25 r:0.5 C6:0.5 Bb5:0.5 F5:1 | E6:0.25 E6:0.25 r:0.5 E6:0.25 E6:0.25 r:0.5 D6:0.5 C6:0.5 G5:1 |'
      ' C6:0.5 E6:0.5 A6:1 G6:0.5 E6:0.5 C6:1 | D6:2 r:1 A5:1 |'
      ' D6:0.25 D6:0.25 r:0.5 D6:0.25 D6:0.25 r:0.5 C6:0.5 Bb5:0.5 F5:1 | E6:0.25 E6:0.25 r:0.5 E6:0.25 E6:0.25 r:0.5 D6:0.5 C6:0.5 G5:1 |'
      ' Eb6:0.5 G6:0.5 Bb6:1 G6:0.5 Eb6:0.5 Bb5:1 | C6:1 G5:0.5 E5:0.5 C5:1 r:1')
turbo = [
    dict(bars=4, chords='F | Eb | Bb | C', mel=None, arp='chip16', bass='oct8', drums='drive', gain=0.78, fill=True),
    dict(bars=8, chords=RA_CH, mel=RA, lead='sq', arp='chip16', bass='oct8', drums='drive', gain=0.92, fill=True, crash=True),
    dict(bars=8, chords=RA_CH, mel=RA, lead='sq', octave='p125', harm='p25', arp='chip16', bass='oct8', pad='strings', drums='drive', gain=1.0, fill=True),
    dict(bars=8, chords=RB_CH, mel=RB, lead='p25', harm='tri', arp='chip16', bass='drive', pad='choir', drums='pop', gain=0.92, fill=True),
    dict(bars=8, chords=RC_CH, mel=RC, lead='sq', octave='p125', arp='chip16', bass='oct8', drums='drive', gain=1.0, fill=True, crash=True),
    dict(bars=8, chords=RA_CH, mel=RA, lead='sq', octave='p25', harm='p125', arp='chip16', bass='oct8', pad='strings', drums='full', gain=1.05, fill=True, crash=True),
    dict(bars=4, chords='Dm | Bb | F | C', mel=None, arp='slowq', bass='whole', pad='choir', drums='shaker', gain=0.62),
    dict(bars=4, chords='Bb | C | Bb | C', mel=None, arp='chip16', bass='oct8', drums='build', gain=0.72, gain_to=1.05),
    dict(bars=8, key=2, chords=RA_CH, mel=RA, lead='sq', octave='p25', harm='p125', arp='chip16', bass='oct8', pad='strings', drums='drive', gain=1.1, fill=True, crash=True),
    dict(bars=8, key=2, chords=RC_CH, mel=RC, lead='sq', octave='p125', harm='p25', arp='chip16', bass='oct8', pad='choir', drums='full', gain=1.05, fill=True),
    dict(bars=4, chords='G | F | Bb | C', mel='B5:4 | A5:2 C6:2 | D6:2 F6:2 | E6:2 G5:1 C6:1', lead='p25', octave='p125', arp='chip16', bass='oct8', drums='half', gain=0.85, fill=True),
]

SONGS['chip-a-hills-of-galilee'] = (120, hills, 401)
SONGS['chip-b-temple-of-the-ancients'] = (96, temple, 402)
SONGS['chip-c-turbo-trail'] = (150, turbo, 403)
SONG_FX['chip-a-hills-of-galilee'] = (0.25, 2 / 3, (0.16, 1.6))
SONG_FX['chip-b-temple-of-the-ancients'] = (0.45, 0.75, (0.28, 3.2))
SONG_FX['chip-c-turbo-trail'] = (0.22, 0.5, (0.08, 1.0))
