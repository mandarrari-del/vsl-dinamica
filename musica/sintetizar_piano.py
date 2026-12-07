# Trilha "lei da atração": piano suave em arpejos + pad quente + sininhos, afinação 432 Hz.
# Feita do zero (sem samples, sem direito autoral). Uso: python sintetizar_piano.py → piano.wav
import numpy as np, wave, pathlib, sys
SR, DUR, BPM = 44100, 100.0, 66
t = np.arange(int(SR * DUR)) / SR
rng = np.random.default_rng(7)
A4 = 432.0
def hz(midi): return A4 * 2 ** ((midi - 69) / 12)
L = np.zeros_like(t); R = np.zeros_like(t)

def toca(f, ini, dur, ganho, pan, brilho=1.0):
    """Nota de piano elétrico/suave: harmônicos que caem em tempos diferentes + leve martelo."""
    a = int(ini * SR); b = min(len(t), int((ini + dur) * SR))
    if a >= len(t): return
    tt = np.arange(b - a) / SR
    env = np.clip(tt / 0.008, 0, 1) * np.exp(-tt / (1.6 * brilho + 0.4))
    s = (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt / 0.9)
         + 0.22 * np.sin(2 * np.pi * 3 * f * tt) * np.exp(-tt / 0.45) + 0.08 * np.sin(2 * np.pi * 4.02 * f * tt) * np.exp(-tt / 0.25))
    s *= env * ganho
    L[a:b] += s * (1 - pan); R[a:b] += s * pan

# Progressão em Fá maior, "esperança": Fá → Dó/Mi → Rém7 → Si♭maj7 (4 compassos de 4 tempos cada acorde)
acordes = [[53, 60, 65, 69, 72], [52, 60, 64, 67, 72], [50, 57, 62, 65, 69], [46, 58, 62, 65, 69]]
padrao = [0, 2, 3, 4, 3, 2, 1, 2]            # arpejo em colcheias
beat = 60 / BPM; compasso = 4 * beat
k = 0; ini = 1.0
while ini < DUR - 4:
    ac = acordes[k % 4]
    toca(hz(ac[0] - 12), ini, 6, 0.20, 0.45, 2.0)            # baixo
    toca(hz(ac[0]), ini, 5, 0.10, 0.4, 1.6)
    for j in range(16):                                      # 2 compassos de colcheias
        n = ac[1:][padrao[j % 8] % 4]
        humano = rng.normal(0, 0.012)
        toca(hz(n + (12 if j in (6, 14) else 0)), ini + j * beat / 2 + humano, 4, 0.085 * (1.0 if j % 4 == 0 else 0.75), 0.35 + 0.3 * (j % 2), 1.2)
    # melodia simples a cada 2 voltas
    if k % 2 == 1:
        for j, n in enumerate([ac[3] + 12, ac[4] + 12, ac[2] + 12]):
            toca(hz(n), ini + compasso * 0.5 + j * beat * 1.5, 4, 0.075, 0.6, 1.8)
    ini += 2 * compasso; k += 1

# Pad quente seguindo os acordes (entra e sai devagar)
k = 0; ini = 0.0
while ini < DUR:
    ac = acordes[k % 4]
    a = int(max(ini - 1.5, 0) * SR); b = min(len(t), int((ini + 2 * compasso + 2) * SR))
    tt = np.arange(b - a) / SR; d = (b - a) / SR
    env = np.clip(tt / 2.5, 0, 1) * np.clip((d - tt) / 2.5, 0, 1)
    for n in ac[1:4]:
        for det, pan in ((-0.25, 0.25), (0.3, 0.75)):
            f = hz(n) + det
            s = 0.022 * env * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt))
            L[a:b] += s * (1 - pan); R[a:b] += s * pan
    ini += 2 * compasso; k += 1

# Sininhos de vez em quando (brilho "mágico")
for ini in np.sort(rng.uniform(3, DUR - 5, 22)):
    n = rng.choice([77, 79, 81, 84, 86, 89])
    toca(hz(n), ini, 3, 0.03, rng.uniform(0.1, 0.9), 0.8)

# loop sem emenda + normalização
x = int(4 * SR)
for c in (L, R):
    c[:x] = c[:x] * np.linspace(0, 1, x) + c[-x:] * np.linspace(1, 0, x)
L, R = L[:-x], R[:-x]
pico = max(abs(L).max(), abs(R).max()); L, R = L / pico * 0.85, R / pico * 0.85
w = wave.open(str(pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "piano.wav")), "wb")
w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.stack([L, R], 1) * 32767).astype(np.int16).tobytes()); w.close()
print("ok", round(len(L) / SR, 1), "s")
