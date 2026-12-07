# Música mística de fundo (afinação 432 Hz), feita do zero: pad em acordes, tigela de cristal,
# sininhos em escala pentatônica e brilho agudo. Sem samples, sem direito autoral.
# Uso: python sintetizar.py [432|528]  →  musica-<tom>.wav (depois o ffmpeg põe reverb e vira mp3)
import numpy as np, wave, pathlib, sys
TOM = sys.argv[1] if len(sys.argv) > 1 else "432"
SR, DUR = 44100, 96.0
t = np.arange(int(SR * DUR)) / SR
rng = np.random.default_rng(432)
A = 432.0 if TOM == "432" else 528.0
def nota(semitons): return A * 2 ** (semitons / 12)   # 0 = tônica (Lá 432 ou Dó 528)

L = np.zeros_like(t); R = np.zeros_like(t)

# 1) PAD: Lám(add9) → Fámaj7 → Dóm aj7 → Sol6, 12 s cada, com fade cruzado e leve desafinação (coro)
acordes = ([[-12, -5, 0, 2, 3], [-16, -9, -4, 0, 3], [-21, -9, -5, -1, 2], [-14, -7, -2, 2, 5]] if TOM == "432" else
           [[-24, -12, -5, 0, 4], [-22, -10, -3, 2, 6], [-17, -12, -5, 0, 4, 7], [-19, -12, -3, 2, 7]])
seg = 12.0
for k in range(int(DUR / seg) + 1):
    ac = acordes[k % 4]; ini = k * seg - 3
    env = np.clip((t - ini) / 4, 0, 1) * np.clip((ini + seg + 6 - t) / 4, 0, 1)
    if not env.any(): continue
    for s in ac:
        f = nota(s)
        for det, pan in ((-0.18, 0.3), (0.21, 0.7)):
            lfo = 1 + 0.002 * np.sin(2 * np.pi * 0.13 * t + s)
            onda = np.sin(2 * np.pi * (f + det) * lfo * t) + 0.35 * np.sin(2 * np.pi * 2 * (f + det) * t) + 0.12 * np.sin(2 * np.pi * 3 * (f + det) * t)
            v = 0.05 * env * onda * (0.75 + 0.25 * np.sin(2 * np.pi * 0.05 * t + s))
            L += v * (1 - pan); R += v * pan

# 2) TIGELA DE CRISTAL: tônica grave batido a cada 12 s, decaimento longo, batimento suave
for ini in np.arange(0.5, DUR, 12.0):
    m = t >= ini; tt = t[m] - ini
    env = np.exp(-tt / 6.0) * np.clip(tt / 0.05, 0, 1)
    f = nota(-12 if TOM == "432" else -12)
    v = 0.16 * env * (np.sin(2 * np.pi * f * tt) * (1 + 0.3 * np.sin(2 * np.pi * 1.7 * tt)) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt) + 0.15 * np.sin(2 * np.pi * f * 5.4 * tt))
    L[m] += v; R[m] += v

# 3) SININHOS: pentatônica menor de Lá, duas oitavas acima, aleatórios mas fixos (semente 432)
penta = [12, 15, 17, 19, 22, 24, 27, 29] if TOM == "432" else [12, 14, 16, 19, 21, 24, 26, 28]
for ini in np.sort(rng.uniform(2, DUR - 4, 46)):
    m = (t >= ini) & (t < ini + 5); tt = t[m] - ini
    f = nota(rng.choice(penta)); pan = rng.uniform(0.15, 0.85); g = rng.uniform(0.035, 0.07)
    env = np.exp(-tt / 1.3) * np.clip(tt / 0.004, 0, 1)
    v = g * env * (np.sin(2 * np.pi * f * tt) + 0.45 * np.sin(2 * np.pi * f * 2.01 * tt) * np.exp(-tt / 0.4) + 0.2 * np.sin(2 * np.pi * f * 3.98 * tt) * np.exp(-tt / 0.2))
    L[m] += v * (1 - pan); R[m] += v * pan

# 4) BRILHO: agudos respirando bem baixinho
for s, fase in ((31, 0), (36, 1.3), (39, 2.1)):
    v = 0.006 * np.sin(2 * np.pi * nota(s) * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t + fase)) ** 2
    L += v; R += v

# 4b) TOM PURO (no 528: a "frequência" audível, respirando devagar)
if TOM == "528":
    v = 0.05 * np.sin(2 * np.pi * 528.0 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.08 * t)) + 0.03 * np.sin(2 * np.pi * 264.0 * t)
    L += v; R += v

# 5) GRAVE: Lá sub, bem leve, pra dar corpo
sub = 0.06 * np.sin(2 * np.pi * nota(-24 if TOM == "432" else -36) * t) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.04 * t))
L += sub; R += sub

# entrada e saída suaves + loop sem emenda (crossfade de 4 s do fim no começo)
x = int(4 * SR)
for c in (L, R):
    c[:x] = c[:x] * np.linspace(0, 1, x) + c[-x:] * np.linspace(1, 0, x)
L, R = L[:-x], R[:-x]
pico = max(abs(L).max(), abs(R).max()); L, R = L / pico * 0.8, R / pico * 0.8
saida = np.stack([L, R], 1)
w = wave.open(str(pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else f"musica-{TOM}.wav")), "wb")
w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((saida * 32767).astype(np.int16).tobytes()); w.close()
print("ok", round(len(L) / SR, 1), "s")
