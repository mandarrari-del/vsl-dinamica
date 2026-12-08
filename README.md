# VSL Dinâmica · skill /vsl-dinamica

Vídeo de vendas que **conversa com a pessoa**: ela digita o nome e a narração fala o nome dela, o vídeo faz uma pergunta com botões e segue por caminhos diferentes conforme a resposta, e **no fim a pessoa escolhe como quer pagar (Pix, cartão ou boleto) e paga ali dentro do vídeo**, pela API da Naut. Sem servidor, vira um botão para o checkout levando as UTMs.

- **Player em HTML** (`modelo/video.html`): capa com play dourado animado e partículas, imagens com zoom lento, legenda que acende palavra por palavra, música de fundo e cartões de clique. Tudo controlado por um único arquivo, `cenas.js`.
- **Copy de ~30 s por caminho**: abertura que pede o nome → pergunta com 3 alternativas → resposta para cada uma → final com o botão.
- **Voz natural pela ElevenLabs** (`gerar-voz.py`): uma fala por cena e uma por nome, com os tempos de cada palavra para a legenda.
- **Música sem direito autoral** (`musica/`): piano "lei da atração", mística 432 Hz ou 528 Hz, gerada no seu computador.
- **Pagamento dentro do vídeo pela API da Naut** (`modelo/pagamento.js` + `modelo/servidor/servidor.mjs`): a voz pergunta a forma de pagamento, comenta a escolha, gera o Pix com QR e copia e cola, cobra o cartão em até 12x (o cartão vira token no navegador pelo SDK da Naut) ou gera o boleto, e confirma na tela quando o webhook `sale.paid` avisa que caiu. A chave de API fica só no servidor. Segue a [documentação nova da Naut](https://docs.navenaut.com).
- **Página de vendas** (`modelo/index.html`) com o vídeo dentro, pronta para celular.

## 🆕 Atualizações recentes

As mais novas ficam em cima. Histórico completo em [NOVIDADES.md](NOVIDADES.md).

| Data | O que chegou | Onde |
|---|---|---|
| 08/12/2026 | **Pagamento atualizado para a API /v1 da Naut** ([docs.navenaut.com](https://docs.navenaut.com)): chave única `NAUT_API_KEY`, `POST /v1/charges`, cartão por token do SDK oficial (o número do cartão não passa mais pelo seu servidor), webhook `sale.paid` com assinatura `x-naut-signature` | [como ligar](referencias/pagamento-naut.md) · [servidor](modelo/servidor/servidor.mjs) · [.env](modelo/.env.exemplo) |
| 07/12/2026 | **Pagamento dentro do vídeo pela API da Naut**: a pessoa escolhe Pix, cartão ou boleto no meio do vídeo, a voz comenta a escolha e ela paga sem sair | [como ligar](referencias/pagamento-naut.md) · [servidor](modelo/servidor/servidor.mjs) · [cartões](modelo/pagamento.js) |
| 07/12/2026 | **Primeira versão**: player interativo, voz que fala o nome, 3 músicas, página de vendas e scripts de criar/testar | [modelo](modelo/) · [música](musica/) · [scripts](scripts/) |

## Instalar (Claude Code)

1. `git clone https://github.com/mandarrari-del/vsl-dinamica ~/.claude/skills/vsl-dinamica` (ou **Code → Download ZIP** e coloque a pasta, com o nome `vsl-dinamica`, em `~/.claude/skills/`).
2. Abra o Claude Code e digite `/vsl-dinamica`, ou peça "faz uma VSL interativa para o meu produto".

Precisa de: Claude Code, Python 3, ffmpeg, uma conta na ElevenLabs e, para o pagamento dentro do vídeo, Node 18+ e uma conta na Naut (navenaut.com). As chaves ficam num arquivo `.env` na pasta do seu projeto, nunca no site.

## Usar sem o Claude

```bash
bash scripts/novo.sh ~/meu-projeto piano      # cria o projeto e a música (piano | 432 | 528)
# edite ~/meu-projeto/cenas.js e coloque as imagens em img/
cd ~/meu-projeto && echo "ELEVENLABS_API_KEY=sua_chave" > .env
python3 gerar-voz.py --contar && python3 gerar-voz.py
bash ~/.claude/skills/vsl-dinamica/scripts/testar.sh ~/meu-projeto
# pagamento pela Naut: preencha NAUT_* no .env (modelo em .env.exemplo) e rode
node servidor/servidor.mjs
```

Formato do `cenas.js`: [referencias/cenas.md](referencias/cenas.md) · Copy: [referencias/copy.md](referencias/copy.md) · Vozes: [referencias/vozes.md](referencias/vozes.md) · Testes: [referencias/testes.md](referencias/testes.md) · Pagamento: [referencias/pagamento-naut.md](referencias/pagamento-naut.md)

## Cuidados

- Imagens: use as suas, geradas por IA ou licenciadas. O modelo não traz imagens.
- Não prometa cura, ganho de dinheiro ou prazo; nada de depoimento inventado.
- Músicas de YouTube/Spotify têm direito autoral: use as daqui.
