// VSL interativa · exemplo "lei da atração" (protótipo).
window.VSL = {
  produto: "Frequência da Abundância",
  checkout: "https://navenaut.com", // exemplo: trocar pelo link do produto na Naut
  capa: "img/abertura-1.jpg",
  capaTexto: "Você não chegou aqui por acaso",
  inicio: "abertura",
  voz: "9LwXyqQB0mUwtLRsS227", // Bianca (feminina, suave)
  musica: { src: "musica-lei-da-atracao.mp3", volume: 0.5 },
  destaque: "#f5cf6b",
  botaoCor: "linear-gradient(135deg, #c9962b, #f5cf6b)",
  botaoTexto: "#1a1205",
  aviso: "",
  tag: false,
  cenas: {
    abertura: {
      texto: "Você não chegou aqui por acaso. O universo trouxe você até esse vídeo. Qual é o seu nome?",
      imgs: ["abertura-1", "abertura-2", "abertura-3"],
      depois: { tipo: "nome", prox: "pergunta" },
    },
    pergunta: {
      nome: true,
      texto: "respira. O que está no caminho da sua riqueza hoje?",
      imgs: ["pergunta-1", "pergunta-2"],
      depois: {
        tipo: "pergunta",
        titulo: "O que está no caminho da sua riqueza?",
        opcoes: [
          { txt: "🔒 Eu travo com dinheiro", prox: "trava" },
          { txt: "🌀 Peço e nada acontece", prox: "nada" },
          { txt: "😔 Não me sinto merecedora", prox: "merece" },
        ],
      },
    },
    trava: {
      texto: "Você pede abundância, mas vibra no medo de faltar. E o universo responde ao que você sente. A virada começa na Frequência da Abundância.",
      imgs: ["pergunta-3", "dinheiro-2", "dinheiro-1"],
      depois: { tipo: "seguir", prox: "final" },
    },
    nada: {
      texto: "Pedir é só o começo. Manifestar é alinhar pensamento, sentimento e ação, todo dia. A virada começa na Frequência da Abundância.",
      imgs: ["paz-1", "dinheiro-3", "abertura-2"],
      depois: { tipo: "seguir", prox: "final" },
    },
    merece: {
      texto: "Lá no fundo, uma voz diz que riqueza é para os outros. Enquanto ela falar alto, nada muda. A virada começa na Frequência da Abundância.",
      imgs: ["paz-2", "dinheiro-1", "final-3"],
      depois: { tipo: "seguir", prox: "final" },
    },
    final: {
      nome: true,
      texto: "são vinte e um dias treinando sua mente na frequência da abundância. Uma meditação e um exercício por dia. Toque no botão e comece sua manifestação.",
      imgs: ["final-1", "final-2", "final-3"],
      depois: { tipo: "cta", botao: "Quero entrar na frequência", titulo: "{nome}, sua manifestação começa hoje" },
    },
  },
  nomes: ["Ana", "Maria", "Juliana", "Fernanda", "Camila", "Amanda", "Bruna", "Jéssica", "Letícia", "Mariana",
          "Gabriela", "Larissa", "Patrícia", "Aline", "Vanessa", "Beatriz", "Carla", "Daniela", "Raquel", "Tatiane",
          "Lucas", "Gabriel", "Rafael", "Felipe", "Bruno", "Thiago", "João", "Pedro", "Carlos", "Marcos"],
};
