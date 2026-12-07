#!/bin/bash
# Uso: testar.sh <pasta> [porta]  → sobe o servidor local e confere se toda cena tem áudio, legenda e imagens
set -e; D="${1:-.}"; PORTA=${2:-8863}; cd "$D"
python3 - <<'PY'
import re, pathlib, unicodedata
js = pathlib.Path("cenas.js").read_text()
ids = re.findall(r'\n    (\w+): \{', js.split("cenas: {")[1])
falta = []
for c in ids:
    for ext in ("mp3", "json"):
        if not pathlib.Path(f"audio/{c}.{ext}").exists(): falta.append(f"audio/{c}.{ext}")
for i in set(re.findall(r'"([\w-]+)"', " ".join(re.findall(r'imgs: \[([^\]]+)\]', js)))):
    if not pathlib.Path(f"img/{i}.jpg").exists(): falta.append(f"img/{i}.jpg")
sem = lambda s: "".join(ch for ch in unicodedata.normalize("NFD", s) if unicodedata.category(ch) != "Mn").lower()
for n in re.findall(r'"([^"]+)"', js.split("  nomes: [")[1].split("]")[0]):
    if not pathlib.Path(f"audio/nomes/{sem(n)}.mp3").exists(): falta.append(f"audio/nomes/{sem(n)}.mp3")
print("cenas:", ", ".join(ids)); print("faltando:", falta or "nada")
PY
if grep -q "^NAUT_SECRET_KEY=sk_" .env 2>/dev/null; then lsof -i :$PORTA >/dev/null 2>&1 || (PORT=$PORTA node servidor/servidor.mjs &); sleep 1; else lsof -i :$PORTA >/dev/null 2>&1 || (python3 -m http.server $PORTA >/dev/null 2>&1 &); fi
echo "abra http://localhost:$PORTA/?v=$(date +%s)  (página)  ·  /video.html (só o vídeo)"
