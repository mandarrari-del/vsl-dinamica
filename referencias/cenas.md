# Formato do cenas.js

```js
window.VSL = {
  produto: "Nome do produto",              // vira o título da aba
  checkout: "https://pay.navenaut.com/XXXX", // o player repassa as UTMs da URL
  capa: "img/abertura-1.jpg",              // fundo da capa (play dourado animado + partículas)
  capaTexto: "Você não chegou aqui por acaso",
  inicio: "abertura",                      // primeira cena
  voz: "9LwXyqQB0mUwtLRsS227",             // voice_id da ElevenLabs (lido pelo gerar-voz.py)
  musica: { src: "musica.mp3", volume: 0.5 },
  destaque: "#f5cf6b",                     // cor da palavra que está sendo falada
  botaoCor: "linear-gradient(135deg, #c9962b, #f5cf6b)",
  botaoTexto: "#1a1205",
  aviso: "",                               // texto pequeno no rodapé do vídeo ("" = nenhum)
  tag: false,                              // false = sem selo "protótipo"
  cenas: {
    abertura: { texto: "...Qual é o seu nome?", imgs: ["abertura-1","abertura-2"], depois: { tipo: "nome", prox: "pergunta" } },
    pergunta: { nome: true, texto: "respira. ...?", imgs: [...],
      depois: { tipo: "pergunta", titulo: "Pergunta no cartão?", opcoes: [
        { txt: "🔒 Alternativa 1", prox: "resp1" }, { txt: "🌀 Alternativa 2", prox: "resp2" }, { txt: "😔 Alternativa 3", prox: "resp3" } ] } },
    resp1: { texto: "...", imgs: [...], depois: { tipo: "seguir", prox: "final" } },
    final: { nome: true, texto: "...Toque no botão...", imgs: [...],
      depois: { tipo: "cta", botao: "Texto do botão", titulo: "{nome}, sua jornada começa hoje" } },
  },
  nomes: ["Ana", "Maria", ...],            // a voz fala só estes
};
```

- `nome: true` → antes da fala da cena toca `audio/nomes/<nome-sem-acento>.mp3` ("Carla,") e a legenda mostra o nome. Por isso o texto dessa cena começa em minúscula.
- `depois.tipo`: `nome` (campo para digitar), `pergunta` (botões que ramificam), `seguir` (vai sozinho para `prox`), `pagamento` (escolha Pix/cartão/boleto pela API da Naut), `dados` (abre o formulário de `metodo`, usado nas cenas `pag_*`), `cta` (cartão final com botão de link).
- Bloco `pagamento: { api, produto, valor, metodos, parcelas, obrigado }`: ver `referencias/pagamento-naut.md`.
- Imagens: `img/<id>.jpg`, trocam igualmente ao longo da fala com zoom lento.
- Escreva números por extenso no texto ("vinte e um dias") para a voz ler natural.
- Cenas novas podem ramificar mais (uma pergunta dentro de um caminho), mas cada caminho deve continuar com ~30–45 s.
