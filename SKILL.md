---
name: vsl-dinamica
description: Cria uma VSL interativa (vídeo de vendas que conversa com a pessoa) - a pessoa digita o nome e a narração fala o nome dela, o vídeo faz uma pergunta com botões e segue por caminhos diferentes conforme a resposta, e termina com a pessoa escolhendo a forma de pagamento (Pix, cartão ou boleto) e pagando ali mesmo pela API da Naut, ou num botão de checkout levando as UTMs. Faz a copy curta (~30 s por caminho) com os copywriters, as imagens em Ken Burns, a voz natural da ElevenLabs com legenda palavra por palavra, a música de fundo sintetizada sem direito autoral (piano "lei da atração", mística 432 Hz ou 528 Hz), a capa com play animado e a página de vendas com o vídeo dentro. Ative em "vsl dinâmica", "vsl dinamica", "vsl interativa", "vídeo que fala o nome", "vídeo com perguntas", "vídeo de vendas interativo", "vsl que ramifica", "/vsl-dinamica".
---

# VSL Dinâmica

Um vídeo feito em HTML (não é MP4): imagens com movimento + voz + legenda + música, e no meio **cartões de clique** (nome, pergunta, continuar, comprar). Funciona em qualquer hospedagem estática e dentro de uma página de vendas.

O modelo vem preenchido com um exemplo completo de lei da atração ("Frequência da Abundância"): troque textos, voz, cores e imagens.

## Arquivos do modelo (`modelo/`)
| Arquivo | O que é |
|---|---|
| `video.html` | O player. Não precisa mexer: tudo vem do `cenas.js`. |
| `cenas.js` | O roteiro: capa, voz, música, cores, cenas, cliques e lista de nomes. **É o único arquivo que muda por projeto.** |
| `index.html` | Página de vendas com o vídeo num iframe 9:16 (fundo céu/galáxia, dourado). Trocar textos, fundo e cores pelo nicho. |
| `gerar-voz.py` | Gera a voz de cada cena e de cada nome na ElevenLabs, com tempo de cada palavra (legenda karaokê). |
| `pagamento.js` + `servidor/servidor.mjs` | Pagamento dentro do vídeo pela API /v1 da Naut (Pix, cartão com token do SDK, boleto). A chave de API fica só no servidor. |
| `.env.exemplo` | Chaves da ElevenLabs e da Naut, preço. Copiar para `.env`. |
| `fonts/` | Montserrat (texto) + Cormorant (títulos finos/itálico), locais. |

Scripts: `scripts/novo.sh <pasta> [piano|432|528]` (copia o modelo e gera a música), `scripts/testar.sh <pasta>` (confere o que falta e sobe o servidor), `musica/fazer-musica.sh`.

## Etapas

### 1. Briefing (pergunte só o que faltar)
Produto e preço, nicho e público (quem é, homem/mulher, idade), a grande dor, o mecanismo (nome do método), link do checkout Naut, tom da voz (feminina suave, masculina descontraída...), estilo de música.

### 2. Copy (~30 s por caminho)
Formato fixo, detalhe em `referencias/copy.md`:
`abertura` (gancho + pede o nome) → `pergunta` (fala o nome + pergunta com 3 alternativas) → 3 cenas de resposta (uma por alternativa, cada uma termina no mecanismo) → `final` (fala o nome + o que é o produto + pergunta "como você prefere pagar?") → 3 falas curtas `pag_pix`, `pag_credit_card`, `pag_boleto` que comentam a escolha e abrem o formulário.
- Pode chamar os copywriters (`/funnel-sales`, agentes Jon Benson, Robert Collier...) e juntar o melhor.
- ~2,5 palavras por segundo. Conte: abertura + pergunta + 1 resposta + final ≈ 75 palavras para 30 s.
- Sem promessa de cura, dinheiro, valor ou prazo. Mostre a copy e espere o OK antes de gastar voz.

### 3. Montar o projeto
```bash
bash ~/.claude/skills/vsl-dinamica/scripts/novo.sh ~/Desktop/Mesa/<projeto> piano
```
Edite `cenas.js` (formato em `referencias/cenas.md`). Imagens: 2–3 por cena, verticais, em `img/<nome>.jpg` (~1080 px de largura, jpg). Pinterest só para protótipo; para anunciar, imagem gerada por IA ou licenciada.

### 4. Voz (gasta créditos da ElevenLabs: pergunte antes)
```bash
cd <projeto> && python3 gerar-voz.py --contar   # mostra quantos caracteres vai gastar
python3 gerar-voz.py                            # gera tudo (pula o que já existe)
python3 gerar-voz.py final                      # refaz só uma cena (apague audio/final.* antes)
```
Chave em `.env` na pasta do projeto (`ELEVENLABS_API_KEY=...`) ou variável de ambiente. Nunca no HTML. Vozes que funcionaram em `referencias/vozes.md`. Sem áudio de uma cena, o player cai na voz do navegador (robótica): serve só para rascunho.

### 5. Música
`piano` = lei da atração/manifestação (esperança). `432` = mística. `528` = "frequência dos milagres" (tom puro audível). Feita do zero em numpy, sem direito autoral. **Nunca baixe música do YouTube/Spotify**: se pedirem uma faixa específica, faça uma no mesmo clima. Volume no `cenas.js` (`musica.volume`, 0.5 = perceptível sem brigar com a voz).

### 6. Testar
```bash
bash ~/.claude/skills/vsl-dinamica/scripts/testar.sh <projeto>
```
No Chrome, percorra **cada caminho**: capa → abertura → digita um nome da lista → pergunta → cada alternativa → final → botão abre o checkout com as UTMs. Para celular, injete um iframe 390×844 (o resize da janela não muda o viewport). Detalhes em `referencias/testes.md`.

### 7. Pagamento pela Naut
Por padrão o final abre a escolha de pagamento (`depois: { tipo: "pagamento" }`). Ligue a API /v1 da Naut (docs.navenaut.com) seguindo `referencias/pagamento-naut.md`: `.env` com `NAUT_API_KEY` (`naut_test_`), `NAUT_PRODUCT_REF` e, para o cartão dentro do vídeo, `NAUT_PUBLISHABLE_KEY`; `node servidor/servidor.mjs`; webhook `sale.paid` cadastrado no painel apontando para `/api/webhook`. No sandbox não dá para marcar Pix como pago: teste o cartão com os cartões de teste e use o reenvio de webhook do painel. Sem servidor, o vídeo cai no link `checkout`. Para só link, use `depois: { tipo: "cta" }`.

### 8. Página de vendas
`index.html` do modelo: headline + vídeo logo abaixo + CTA, dores (as mesmas da pergunta), método, como funciona, oferta, garantia de 7 dias, FAQ, rodapé com termos/privacidade/contato e aviso de que o resultado não é garantido. Seções sempre com cor e fundo, nunca bloco só de texto. Botões apontam para o checkout repassando as UTMs.

### 9. Publicar (só com OK)
Com pagamento pela API: hospedagem que roda Node (Render, Railway, VPS) com HTTPS. Só com link de checkout: pasta estática (Vercel, Netlify). Antes: checkout real, preço, imagens próprias, links legais.

## Regras
- Fonte fina: legenda 400, botões/títulos 500, títulos grandes em Cormorant itálico.
- Sem tag "protótipo" nem aviso dentro do vídeo quando for para valer (`aviso: ""`, `tag: false`).
- Nome fora da lista: aparece escrito, mas a voz não fala. Ponha na lista os 30 nomes mais comuns do público.
- Não prometer ganho, cura ou prazo; nada de depoimento inventado.
