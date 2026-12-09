# Togo the Sled Dog picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 62.595 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.358, 2: 9.891, 3: 13.321, 4: 17.379, 5: 22.257, 6: 24.485, 7: 29.826, 8: 33.365, 9: 35.129, 10: 37.958, 11: 41.989, 12: 46.511, 13: 50.706, 14: 54.299, 15: 58.248, 16: 60.558}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # Nome, January 1925
SETTING_END = SENT[3]                    # relay begins
HOOP = SENT[2]
SLIP = SENT[2]                           # serum crate in Nenana
BURST = SENT[8]                          # Luckily, Togo found the way
BURST_SENT = SENT[9]                     # Unluckily, cameras
BLAST = SENT[6]                          # Norton Sound ice crossing
WALL = 31.8                              # ice crack / wrong turn
GALLONS = SENT[3]                        # teams relay the serum
WAVE = SENT[9]                           # press camera for Balto
TEA = SENT[5]                            # twelve-year-old veteran
WAKE = SENT[14]                          # Seward Park statue, 2001
SNAP = 31.8                              # crack moment, soft thud then quiet
DIED2 = SENT[15]
LUCKILY = SENT[8]
UNLUCKY = SENT[9]
VAT = SENT[10]                           # relay-baton analogy
HOOPS = SENT[10]
STRAIN = 40.2                            # baton passed paw to paw
BALLOON = SENT[11]                       # Balto's final miles
POP = SENT[12]                           # serum arrives in Nome
AFTER = SENT[13]                         # Togo waited 76 years
CENTURY = SENT[15]
THEATRE = SENT[15]                       # callback run past the statue
STILL = SENT[15]
END = DUR

# music dropout: silent on the ice crack / wrong turn in the dark,
# returning warm on "Luckily, Togo found the way across."
QUAKE = 31.8                             # ice crack
DROPOUT_START = QUAKE
RETURN = SENT[8]                         # Luckily
CRASH = SNAP
BOWL_ANALOGY = SENT[10]
LAKE = SENT[15]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
