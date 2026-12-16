# =====================================================================
# Theme 1, take 2 – "Derekh Hadasha" (A New Path): D major, 124 BPM
# A wistful verse in B minor ("we should have gone long ago"), a rising pre-chorus,
# and a bright, bouncing hook. The last chorus is lifted to E through C – D (bVI – bVII).
# =====================================================================
HOOK_CH = 'D | A | Bm | G | D | A | G A | D'
HOOK = ('F#5:0.5 F#5:0.5 A5:1 F#5:0.5 E5:0.5 D5:1 | E5:0.5 E5:0.5 A5:1.5 r:0.5 A4:0.5 C#5:0.5 |'
        ' D5:0.5 D5:0.5 F#5:1 D5:0.5 C#5:0.5 B4:1 | D5:0.5 E5:0.5 D5:1.5 r:1 A4:0.5 |'
        ' F#5:0.5 F#5:0.5 A5:1 F#5:0.5 E5:0.5 D5:1 | E5:0.5 E5:0.5 B5:1.5 A5:0.5 G5:0.5 F#5:0.5 |'
        ' G5:1 F#5:0.5 E5:0.5 E5:1 F#5:0.5 E5:0.5 | D5:2 r:1.5 A4:0.5')
VERSE_CH = 'Bm | G | D | A | Bm | G | Em | A'
VERSE = ('F#4:1.5 B4:0.5 D5:2 | C#5:0.5 B4:0.5 A4:1 G4:2 | A4:1.5 D5:0.5 F#5:2 | E5:3 r:1 |'
         ' F#4:1.5 B4:0.5 D5:1 F#5:1 | G5:1.5 F#5:0.5 D5:2 | E5:1 G5:1 B5:1 A5:1 | A5:3 r:1')
PRE_CH = 'G | A | F#m Bm | G A'
PRE = ('D5:0.5 D5:0.5 D5:0.5 E5:0.5 D5:1 B4:1 | C#5:0.5 C#5:0.5 C#5:0.5 D5:0.5 E5:2 |'
       ' F#5:0.5 F#5:0.5 E5:0.5 F#5:0.5 F#5:1 D5:1 | G5:1 G5:0.5 F#5:0.5 E5:1.5 A4:0.5')
ROAD_CH = 'G | D | A | Bm | G | D | Em | A'
ROAD = ('B5:0.5 A5:0.5 G5:0.5 A5:0.5 B5:1 D6:1 | A5:1.5 F#5:0.5 D5:2 | C#6:0.5 B5:0.5 A5:0.5 B5:0.5 C#6:1 E6:1 | D6:1.5 B5:0.5 F#5:2 |'
        ' B5:0.5 A5:0.5 G5:0.5 A5:0.5 B5:1 G5:1 | A5:1 F#5:1 D5:1 F#5:1 | G5:1 B5:1 E6:1 D6:0.5 C#6:0.5 | A5:2 E5:1 C#5:0.5 A4:0.5')
LIFT_CH = 'Bm | G | C | D'
LIFT = 'F#5:1 B5:1 D6:2 | B5:1 G5:1 D5:2 | E5:1 G5:1 C6:2 | D6:1 A5:1 F#5:1 B4:1'
theme1b = [
    dict(bars=4, chords='D | A | Bm | G', mel='F#5:0.5 F#5:0.5 A5:1 F#5:0.5 E5:0.5 D5:1 | E5:0.5 E5:0.5 A5:1.5 r:1.5 | D5:0.5 D5:0.5 F#5:1 D5:0.5 C#5:0.5 B4:1 | D5:0.5 E5:0.5 D5:3',
         lead='bells', arp='harp8', bass='whole', pad='strings', gain=0.68),
    dict(bars=8, chords=VERSE_CH, mel=VERSE, lead='flute', arp='harpq', bass='half', pad='strings', drums='shaker', gain=0.72),
    dict(bars=4, chords=PRE_CH, mel=PRE, lead='flute', octave='bells', arp='pizz16', bass='eighths', pad='strings', drums='build', gain=0.75, gain_to=1.0),
    dict(bars=8, chords=HOOK_CH, mel=HOOK, lead='hero', octave='bells', arp='harp8', stabs=True, claps=True, bass='eighths', pad='strings', drums='pop', gain=1.0, fill=True, crash=True),
    dict(bars=8, chords=ROAD_CH, mel=ROAD, lead='flute', harm='strings', arp='harp8', stabs=True, bass='drive', pad='choir', drums='pop', gain=0.95, fill=True),
    dict(bars=8, chords=HOOK_CH, mel=HOOK, lead='hero', octave='flute', harm='strings', arp='harp8', stabs=True, claps=True, bass='eighths', pad='strings', drums='full', gain=1.05, fill=True, crash=True),
    dict(bars=8, chords=VERSE_CH, mel=VERSE, lead='bells', dbl='flute', arp='harpq', bass='whole', pad='choir', drums='shaker', gain=0.62),
    dict(bars=4, chords=LIFT_CH, mel=LIFT, lead='strings', octave='bells', arp='pizz16', bass='eighths', pad='choir', drums='build', gain=0.75, gain_to=1.05),
    dict(bars=8, key=2, chords=HOOK_CH, mel=HOOK, lead='hero', octave='flute', harm='strings', arp='harp8', stabs=True, claps=True, bass='eighths', pad='choir', drums='full', gain=1.12, fill=True, crash=True),
    dict(bars=8, key=2, chords=ROAD_CH, mel=ROAD, lead='strings', octave='bells', harm='cello', arp='harp8', stabs=True, claps=True, bass='drive', pad='strings', drums='pop', gain=1.02, fill=True),
    dict(bars=4, chords='E | D | G | A', mel='B5:4 | A5:2 F#5:2 | G5:2 B5:2 | A5:2 E5:1 C#5:1', lead='strings', octave='bells', arp='harpq', bass='whole', pad='choir', drums='half', gain=0.8, fill=True),
]
SONGS['theme-1-new-path'] = (124, theme1b, 303)
