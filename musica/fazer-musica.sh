#!/bin/bash
# Uso: fazer-musica.sh <piano|432|528> <saida.mp3>
# piano = lei da atração (arpejos esperançosos) · 432 = mística (pad + tigela + sininhos) · 528 = "frequência dos milagres" com o tom 528 Hz audível
set -e
TIPO=${1:-piano}; SAIDA=${2:-musica.mp3}; AQUI="$(cd "$(dirname "$0")" && pwd)"
TMP=$(mktemp -d); VENV="$HOME/.cache/vsl-interativa-venv"
[ -x "$VENV/bin/python" ] || { python3 -m venv "$VENV"; "$VENV/bin/pip" install -q numpy; }
if [ "$TIPO" = piano ]; then "$VENV/bin/python" "$AQUI/sintetizar_piano.py" "$TMP/m.wav"
  FX="aecho=0.8:0.75:90|210|380|620:0.3|0.22|0.16|0.1,aecho=0.7:0.6:1300|2100:0.2|0.12,lowpass=f=8000"
else "$VENV/bin/python" "$AQUI/sintetizar_mistica.py" "$TIPO" "$TMP/m.wav"
  FX="aecho=0.8:0.7:120|260|430|690:0.32|0.24|0.18|0.12,aecho=0.7:0.6:1100|1900:0.22|0.14,lowpass=f=9000"; fi
ffmpeg -loglevel error -y -i "$TMP/m.wav" -af "$FX,highpass=f=40,loudnorm=I=-17:TP=-1.5:LRA=11" -b:a 160k "$SAIDA"
rm -rf "$TMP"; echo "ok $SAIDA"
