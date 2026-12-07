#!/bin/bash
# Uso: novo.sh <pasta-do-projeto> [piano|432|528]
# Copia o modelo (player + página + cenas.js + voz) e já gera a música de fundo.
set -e
DEST="${1:?informe a pasta}"; TIPO=${2:-piano}; S="$(cd "$(dirname "$0")/.." && pwd)"
[ -e "$DEST/cenas.js" ] && { echo "já existe projeto em $DEST"; exit 1; }
mkdir -p "$DEST"; cp -R "$S/modelo/." "$DEST/"
rm -f "$DEST"/audio/*.mp3 "$DEST"/audio/*.json "$DEST"/audio/nomes/*.mp3 2>/dev/null || true
bash "$S/musica/fazer-musica.sh" "$TIPO" "$DEST/musica.mp3"
sed -i '' 's|src: "musica-lei-da-atracao.mp3"|src: "musica.mp3"|' "$DEST/cenas.js"
echo "pronto: $DEST  →  edite cenas.js, coloque as imagens em img/ e rode: cd \"$DEST\" && python3 gerar-voz.py --contar"
