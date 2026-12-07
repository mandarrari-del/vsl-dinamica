# Gera a voz (ElevenLabs) de cada cena + os nomes, com marcação de tempo por palavra para a legenda.
# Uso: python3 gerar-voz.py [--contar] [cena ...]
# Chave: variável ELEVENLABS_API_KEY ou um arquivo .env nesta pasta (ELEVENLABS_API_KEY=...). Nunca vai para o site.
import json, base64, os, re, subprocess, sys, urllib.request, pathlib, unicodedata
aqui = pathlib.Path(__file__).parent
js = (aqui / "cenas.js").read_text()
m = re.search(r'voz: "([^"]+)"', js)
VOZ, MODELO, RAPIDEZ = (m.group(1) if m else "4XmhZ74tBbUVCXIYNMMo"), "eleven_v4", 1.08
cenas = dict(re.findall(r'\n    (\w+): \{\n(?:.*\n)*?      texto: "([^"]+)"', js.split("cenas: {")[1]))
nomes = re.findall(r'"([^"]+)"', js.split("  nomes: [")[1].split("]")[0])
def sem(s): return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()
total = sum(len(t) for t in cenas.values()) + sum(len(n) + 1 for n in nomes)
print(f"{len(cenas)} cenas + {len(nomes)} nomes = {total} caracteres")
if "--contar" in sys.argv: sys.exit()
env = dict(os.environ)
for arq in (aqui / ".env", pathlib.Path.home() / ".elevenlabs.env"):
    if arq.exists():
        for l in arq.read_text().splitlines():
            if "=" in l and not l.strip().startswith("#"):
                k, v = l.strip().split("=", 1); env.setdefault(k, v.strip().strip('"').strip("'"))
chave = env.get("ELEVENLABS_API_KEY") or env.get("ELEVEN_API_KEY")
if not chave: sys.exit("Falta a chave: crie .env nesta pasta com ELEVENLABS_API_KEY=...")
def fala(texto, destino, tempos=None):
    if destino.exists(): return
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOZ}/with-timestamps",
        data=json.dumps({"text": texto, "model_id": MODELO, "language_code": "pt", "voice_settings": {"stability": 0.38, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True}}).encode(),
        headers={"xi-api-key": chave, "Content-Type": "application/json"})
    j = json.load(urllib.request.urlopen(req, timeout=180))
    cru = destino.with_suffix(".cru.mp3"); cru.write_bytes(base64.b64decode(j["audio_base64"]))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(cru), "-af",
        f"silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,atempo={RAPIDEZ},loudnorm=I=-16:TP=-1.5:LRA=9",
        "-ar", "44100", "-b:a", "160k", str(destino)], check=True)
    cru.unlink()
    if tempos:
        al = j.get("normalized_alignment") or j["alignment"]
        pal, cur, ini, fim = [], "", 0, 0
        primeiro = next((a for ch, a in zip(al["characters"], al["character_start_times_seconds"]) if not ch.isspace()), 0)
        for ch, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
            if ch.isspace():
                if cur: pal.append([cur, round((ini - primeiro) / RAPIDEZ, 3), round((fim - primeiro) / RAPIDEZ, 3)]); cur = ""
                continue
            if not cur: ini = a
            cur += ch; fim = b
        if cur: pal.append([cur, round((ini - primeiro) / RAPIDEZ, 3), round((fim - primeiro) / RAPIDEZ, 3)])
        tempos.write_text(json.dumps(pal, ensure_ascii=False))
    print("ok", destino.name)
(aqui / "audio/nomes").mkdir(parents=True, exist_ok=True)
so = [a for a in sys.argv[1:] if not a.startswith("--")]
for cid, texto in cenas.items():
    if so and cid not in so: continue
    fala(texto, aqui / f"audio/{cid}.mp3", aqui / f"audio/{cid}.json")
for n in ([] if so else nomes):
    fala(n + ",", aqui / f"audio/nomes/{sem(n)}.mp3")
