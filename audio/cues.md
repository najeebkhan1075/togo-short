# Togo the Sled Dog - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,004,540 samples = 62.595 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.6 LU, max momentary -8.0 LUFS, max short-term -12.1 LUFS
- Stems: voice -13.8 LUFS, music -24.2 LUFS, sfx -33.7 LUFS (voice gain +6.01 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 4.13 dB, active (>0.1 dB) on 14.48 % of samples, >0.5 dB on 6.53 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.6 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.4 LUFS
    LRA high:  -12.8 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.36 | -11.8 | -21.6 | -36.5 | -21.4 | 9.6 | 9.3 | 2.7 |
| setting | 4.36-13.32 | -13.7 | -24.2 | -30.4 | -23.4 | 9.6 | 9.0 | 3.5 |
| action | 13.32-31.80 | -13.6 | -23.6 | -36.7 | -23.4 | 9.8 | 10.9 | 5.0 |
| burst (dropout) | 31.80-33.37 | -14.2 | -23.8 | -26.6 | -22.1 | 7.9 | 7.0 | 1.2 |
| return | 33.37-37.96 | -14.0 | -26.0 | -31.7 | -25.4 | 11.4 | 12.9 | 6.0 |
| bowl | 37.96-50.71 | -14.1 | -25.6 | -35.0 | -25.8 | 11.7 | 13.4 | 6.6 |
| consequence | 50.71-58.25 | -14.4 | -25.7 | -37.3 | -25.3 | 10.9 | 13.6 | 4.7 |
| callback | 58.25-62.59 | -15.9 | -26.9 | -37.7 | -26.5 | 10.6 | 10.5 | 2.6 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.3, setting -9.3, action -6.8, return -7.4, bowl -9.5, consequence -8.5, callback -12.0, dropout -6.8.

Rides (music only, dB): 3.55-4.05 s -3.0, 51.20-51.65 s -4.0, 64.90-65.40 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'thirty-three men climbed out.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under eighteen safe dives, routine |
| 12.45 | 374 | action march: the next dive, then Falcon lowering and divers docking (theme repeats) |
| 13.30 | 399 | action: snare roll crescendo into the dead stop on the valve failure |
| 14.25 | 428 | DEAD STOP on the valve failure - music silent through the loss, respectful |
| 18.70 | 561 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as the 33 wait and hope |
| 43.00 | 1290 | analogy: music-box theme A1 over the cup-on-bottle analogy |
| 46.75 | 1402 | trips to daylight: march returns, 6 whistlers, theme A1-A4 |
| 51.69 | 1551 | DEAD STOP on the jammed cable - held breath after midnight |
| 53.90 | 1617 | hauled by hand: warm pad returns, all thirty-three survived |
| 60.85 | 1826 | callback: Sailfish sails, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 65.15 | 1955 | final Bb chord on hope answered, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.8 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | Alaska wind over snow (hook-setting) | -29 | -29.0 | -42.8 | +0.00 |
| 2 | 1.090 | 32.7 | bell_knock | sled harness bells jingle (hook) | -8 | -14.0 | -27.8 | +0.00 |
| 3 | 4.358 | 130.7 | family_murmur | Nome townsfolk murmur in the cold | -10 | -16.0 | -30.0 | +0.00 |
| 4 | 9.891 | 296.7 | warning_clank | serum crate lifted: wood clank + harness rattle | -7 | -13.0 | -26.8 | +0.00 |
| 5 | 13.321 | 399.6 | doors_smash | sled teams surge: snow spray + runners (no voices) | -5 | -11.0 | -24.8 | +0.00 |
| 6 | 22.257 | 667.7 | cat_bell | veteran's harness bell (gentle, far) | -16 | -22.0 | -35.8 | +0.20 |
| 7 | 24.485 | 734.5 | exploded_hit | sea-ice crossing: ice ticks + harness clink | -6 | -12.0 | -25.8 | +0.00 |
| 8 | 31.800 | 954.0 | amb_blast (bed, integrated) | low ice rumble bed (crack in the dark, gentle) | -18 | -18.0 | -31.8 | +0.00 |
| 9 | 31.800 | 954.0 | house_wreck | ice crack: strain whoosh + soft thud (gentle) | -5 | -11.0 | -24.8 | +0.00 |
| 10 | 31.800 | 954.0 | impact_boom | ice crack moment: soft thud, then quiet | -12 | -18.0 | -31.8 | +0.00 |
| 11 | 33.365 | 1001.0 | amb_farm2 (bed, integrated) | warm wind returns (luckily-analogy-statue-callback) | -30 | -30.0 | -43.8 | +0.00 |
| 12 | 33.365 | 1001.0 | release_clank | Togo reaches shore: sled runners + bell clink | -10 | -16.0 | -29.8 | +0.00 |
| 13 | 35.129 | 1053.9 | fall_whistle | press camera whoosh + flash pop for Balto | -6 | -12.0 | -25.8 | +0.00 |
| 14 | 37.958 | 1138.7 | squeeze_creak | sled leather creak, relay analogy | -9 | -15.0 | -28.8 | +0.00 |
| 15 | 40.200 | 1206.0 | hands_strain | baton passed: soft whoosh + harness creak | -10 | -16.0 | -29.8 | +0.00 |
| 16 | 41.989 | 1259.7 | empty_swell | wind swell as Balto runs the final miles | -10 | -16.0 | -29.8 | +0.00 |
| 17 | 46.511 | 1395.3 | empty_pop | serum crate opened: pop + relief | -5 | -11.0 | -24.8 | +0.00 |
| 18 | 50.706 | 1521.2 | survived_clank | long wait: quiet harness clanks in snow | -11 | -17.0 | -30.8 | +0.00 |
| 19 | 54.299 | 1629.0 | chickens_gone | park crowd murmur, statue honoured | -13 | -19.0 | -33.1 | +0.00 |
| 20 | 58.248 | 1747.4 | crater_steps | paw steps in snow, callback run | -16 | -22.0 | -35.8 | +0.00 |
| 21 | 59.048 | 1771.4 | theatre_step | quiet paw step 2/3 past the statue | -16 | -22.0 | -35.8 | +0.20 |
| 22 | 59.848 | 1795.4 | theatre_step | quiet paw step 3/3 past the statue | -16 | -22.0 | -35.8 | +0.00 |
| 23 | 61.695 | 1850.8 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.8 | +0.30 |
