# VSL Interativa · skill /vsl-interativa

Vídeo de vendas que **conversa com a pessoa**: ela digita o nome e a narração fala o nome dela, o vídeo faz uma pergunta com botões e segue por caminhos diferentes conforme a resposta, e termina num botão de compra (Naut ou qualquer checkout) levando as UTMs do anúncio.

- **Player em HTML** (`modelo/video.html`): capa com play dourado animado e partículas, imagens com zoom lento, legenda que acende palavra por palavra, música de fundo e cartões de clique. Tudo controlado por um único arquivo, `cenas.js`.
- **Copy de ~30 s por caminho**: abertura que pede o nome → pergunta com 3 alternativas → resposta para cada uma → final com o botão.
- **Voz natural pela ElevenLabs** (`gerar-voz.py`): uma fala por cena e uma por nome, com os tempos de cada palavra para a legenda.
- **Música sem direito autoral** (`musica/`): piano "lei da atração", mística 432 Hz ou 528 Hz, gerada no seu computador.
- **Página de vendas** (`modelo/index.html`) com o vídeo dentro, pronta para celular.

## 🆕 Atualizações recentes

As mais novas ficam em cima. Histórico completo em [NOVIDADES.md](NOVIDADES.md).

| Data | O que chegou | Onde |
|---|---|---|
| 07/12/2026 | **Primeira versão**: player interativo, voz que fala o nome, 3 músicas, página de vendas e scripts de criar/testar | [modelo](modelo/) · [música](musica/) · [scripts](scripts/) |

## Instalar (Claude Code)

1. `git clone https://github.com/mandarrari-del/vsl-interativa ~/.claude/skills/vsl-interativa` (ou **Code → Download ZIP** e coloque a pasta, com o nome `vsl-interativa`, em `~/.claude/skills/`).
2. Abra o Claude Code e digite `/vsl-interativa`, ou peça "faz uma VSL interativa para o meu produto".

Precisa de: Claude Code, Python 3, ffmpeg e uma conta na ElevenLabs (a chave fica num arquivo `.env` na pasta do seu projeto, nunca no site).

## Usar sem o Claude

```bash
bash scripts/novo.sh ~/meu-projeto piano      # cria o projeto e a música (piano | 432 | 528)
# edite ~/meu-projeto/cenas.js e coloque as imagens em img/
cd ~/meu-projeto && echo "ELEVENLABS_API_KEY=sua_chave" > .env
python3 gerar-voz.py --contar && python3 gerar-voz.py
bash ~/.claude/skills/vsl-interativa/scripts/testar.sh ~/meu-projeto
```

Formato do `cenas.js`: [referencias/cenas.md](referencias/cenas.md) · Copy: [referencias/copy.md](referencias/copy.md) · Vozes: [referencias/vozes.md](referencias/vozes.md) · Testes: [referencias/testes.md](referencias/testes.md)

## Cuidados

- Imagens: use as suas, geradas por IA ou licenciadas. O modelo não traz imagens.
- Não prometa cura, ganho de dinheiro ou prazo; nada de depoimento inventado.
- Músicas de YouTube/Spotify têm direito autoral: use as daqui.
