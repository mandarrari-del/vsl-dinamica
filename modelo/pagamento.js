// Pagamento dentro do vídeo (API da Naut via o seu servidor: servidor/servidor.mjs).
// A página NUNCA vê a chave secreta: ela só conversa com /api/* do seu próprio domínio.
// Configuração no cenas.js:  pagamento: { api: "/api", valor: 4700, metodos: ["pix","credit_card","boleto"], parcelas: 12 }
// API /v1 da Naut (docs.navenaut.com): Pix e boleto saem do servidor; o cartão vira token no navegador pelo SDK oficial
// (precisa da chave publicável NAUT_PUBLISHABLE_KEY no .env). Sem ela, o cartão abre o checkout da Naut (V.checkout).
(() => {
  const V = window.VSL, P = V.pagamento || {}, API = P.api || "/api";
  const $ = (id) => document.getElementById(id);
  const brl = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const so = (s) => (s || "").replace(/\D/g, "");
  const NOMES = { pix: "Pix", credit_card: "Cartão de crédito", boleto: "Boleto" };
  const DICA = { pix: "Aprovação na hora", credit_card: `Em até ${P.parcelas || 12}x`, boleto: "Aprova em até 3 dias úteis" };
  const ICONE = {
    pix: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l9 9-9 9-9-9 9-9z"/><path d="M8 12h8"/></svg>',
    credit_card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg>',
    boleto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/></svg>',
  };
  let metodo = null, nomeVideo = "", ref = "", vigia = 0, cfg = {}, sdk = null;
  const SDK = { src: "https://assets.navenaut.com/sdk/card/v1.1.0/naut.js", integrity: "sha384-aB4l2KiBxEvNbnU6GOR5VMY4FKyl83lW37zxQDzXv1xXZ4TGXtIpCVdjnUKQZ1qg" };
  const carregaSdk = () => sdk || (sdk = new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = SDK.src; s.integrity = SDK.integrity; s.crossOrigin = "anonymous";
    s.onload = () => ok(window.Naut.init({ publishableKey: cfg.pk })); s.onerror = () => { sdk = null; erro(new Error("sdk")); };
    document.head.appendChild(s);
  }));

  const html = `
  <div class="painel" id="pPag"><div class="card">
    <h2 id="pgTit"></h2><p class="pg-preco" id="pgPreco"></p><div id="pgOps"></div>
  </div></div>
  <div class="painel" id="pDados"><form class="card pg-form" id="fDados" novalidate>
    <button type="button" class="pg-volta" id="pgVolta">← trocar forma de pagamento</button>
    <h2 id="dTit"></h2>
    <label>Nome completo<input id="dNome" autocomplete="name" required minlength="3"></label>
    <label>E-mail (o acesso chega nele)<input id="dEmail" type="email" autocomplete="email" inputmode="email" required></label>
    <label>Celular com DDD<input id="dFone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="15" placeholder="(11) 90000-0000" required></label>
    <label>CPF<input id="dDoc" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="000.000.000-00" required></label>
    <div id="dCartao" hidden>
      <label>Número do cartão<input id="cNum" inputmode="numeric" autocomplete="cc-number" maxlength="23"></label>
      <label>Nome impresso no cartão<input id="cTitular" autocomplete="cc-name"></label>
      <div class="pg-lado"><label>Validade<input id="cVal" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/AA" maxlength="5"></label>
      <label>CVV<input id="cCvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4"></label></div>
      <label>Parcelas<select id="cParc"></select></label>
    </div>
    <p class="pg-erro" id="dErro" role="alert"></p>
    <button class="btn cta" type="submit" id="dBtn"></button>
    <p class="pg-seguro">🔒 Pagamento processado pela Naut</p>
  </form></div>
  <div class="painel" id="pRes"><div class="card" id="rCard"></div></div>`;
  document.getElementById("tela").insertAdjacentHTML("beforeend", html);

  const css = document.createElement("style");
  css.textContent = `
  #pPag .card, #pDados .card, #pRes .card { max-height: 86%; overflow: auto; }
  .pg-preco { margin: -6px 0 12px; font-size: 15px; opacity: .85; }
  .pg-met { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 58px; margin-top: 10px; padding: 12px 16px; border-radius: 14px; border: 1px solid rgba(255,255,255,.22); background: rgba(255,255,255,.08); color: #fff; font: 400 16px "Montserrat", system-ui, sans-serif; text-align: left; cursor: pointer; transition: background .2s, transform .15s; }
  .pg-met:hover, .pg-met:focus-visible { background: rgba(255,255,255,.16); }
  .pg-met svg { width: 26px; height: 26px; flex: none; color: var(--destaque, #f5cf6b); }
  .pg-met small { display: block; font-size: 12px; opacity: .7; }
  .pg-form label { display: block; margin-top: 10px; font-size: 12px; opacity: .85; }
  .pg-form input, .pg-form select { display: block; width: 100%; margin-top: 4px; padding: 12px 14px; min-height: 46px; border-radius: 12px; border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.35); color: #fff; font: 400 16px "Montserrat", system-ui, sans-serif; }
  .pg-form select option { color: #111; }
  .pg-lado { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pg-volta { background: none; border: 0; color: inherit; opacity: .7; font: 400 13px "Montserrat", sans-serif; padding: 0 0 8px; cursor: pointer; }
  .pg-erro { min-height: 1em; margin: 10px 0 0; color: #ffb4a8; font-size: 13px; }
  .pg-seguro { margin: 10px 0 0; text-align: center; font-size: 12px; opacity: .65; }
  .pg-qr { display: block; width: 180px; height: 180px; margin: 4px auto 12px; background: #fff; border-radius: 12px; padding: 8px; }
  .pg-codigo { width: 100%; padding: 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.35); color: #fff; font: 400 12px ui-monospace, monospace; resize: none; height: 64px; }
  .pg-espera { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; font-size: 13px; opacity: .85; }
  .pg-espera i { width: 10px; height: 10px; border-radius: 50%; background: var(--destaque, #f5cf6b); animation: pgpulsa 1.2s ease-in-out infinite; }
  @keyframes pgpulsa { 50% { opacity: .25; } }
  .pg-ok { font-size: 44px; text-align: center; }
  .btn[disabled] { opacity: .6; cursor: wait; }`;
  document.head.appendChild(css);

  const fecha = () => ["pPag", "pDados", "pRes"].forEach((id) => $(id).classList.remove("on"));
  const linkCheckout = () => { const u = new URL(V.checkout); new URLSearchParams(location.search).forEach((v, k) => u.searchParams.set(k, v)); return u.toString(); };

  // ---------- 1. escolher a forma de pagamento ----------
  window.abrePagamento = (d, nome) => {
    nomeVideo = nome || "";
    ref = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, "").slice(0, 20);
    $("pgTit").textContent = (d.titulo || "{nome}, como você prefere pagar?").replace("{nome}, ", nome ? nome + ", " : "").replace(/^./, (c) => c.toUpperCase());
    $("pgPreco").textContent = P.valor ? `${P.produto || V.produto}: ${brl(P.valor)}` : "";
    $("pgOps").innerHTML = "";
    (P.metodos || ["pix", "credit_card", "boleto"]).forEach((m) => {
      const b = document.createElement("button");
      b.className = "pg-met"; b.type = "button";
      b.innerHTML = `${ICONE[m]}<span>${NOMES[m]}<small>${DICA[m]}</small></span>`;
      b.onclick = () => {
        // cartão sem chave publicável: vai para o checkout da Naut (com as UTMs)
        if (m === "credit_card" && !cfg.cartao && V.checkout) { window.top.location.href = linkCheckout(); return; }
        // se existir a cena "pag_<metodo>" no cenas.js, a voz comenta a escolha antes do formulário
        if (V.cenas["pag_" + m] && window.tocaCena) { metodo = m; fecha(); if (window.onPagamento) window.onPagamento("metodo", m); window.tocaCena("pag_" + m); }
        else escolhe(m);
      };
      $("pgOps").appendChild(b);
    });
    fecha(); $("pPag").classList.add("on");
    if (window.onPagamento) window.onPagamento("abriu");
  };

  // ---------- 2. dados do comprador ----------
  function escolhe(m) {
    metodo = m;
    $("dTit").textContent = m === "pix" ? "Pagar com Pix" : m === "boleto" ? "Pagar com boleto" : "Pagar com cartão";
    $("dBtn").textContent = m === "pix" ? "Gerar Pix" : m === "boleto" ? "Gerar boleto" : "Pagar agora";
    $("dCartao").hidden = m !== "credit_card";
    if (!$("dNome").value) $("dNome").value = nomeVideo;
    $("dErro").textContent = "";
    if (m === "credit_card") carregaParcelas();
    fecha(); $("pDados").classList.add("on");
    if (window.onPagamento) window.onPagamento("metodo", m);
  }
  window.abreDados = (m) => escolhe(m || metodo);
  // sem o servidor configurado (ex.: hospedagem só estática), o final vira o botão de link do checkout
  fetch(`${API}/config`).then((r) => r.json()).then((c) => { cfg = c; if (!c.ok) throw 0; }).catch(() => { delete window.abrePagamento; delete window.abreDados; });
  $("dFone").oninput = (e) => { const d = so(e.target.value).slice(0, 11); e.target.value = d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3") : d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3").replace(/[-( )]+$/, ""); };
  $("pgVolta").onclick = () => { fecha(); $("pPag").classList.add("on"); };
  $("dDoc").oninput = (e) => { const d = so(e.target.value).slice(0, 11); e.target.value = d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"); };
  $("cNum").oninput = (e) => { e.target.value = so(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "); };
  $("cVal").oninput = (e) => { const d = so(e.target.value).slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; };

  function carregaParcelas() {
    const sel = $("cParc");
    if (sel.options.length) return;
    // a API /v1 não devolve a tabela de parcelas de cobrança avulsa: o banco mostra o valor da parcela (juros do comprador)
    const max = Math.min(P.parcelas || 12, cfg.parcelas || 12);
    sel.innerHTML = Array.from({ length: max }, (_, i) => i + 1).map((n) =>
      `<option value="${n}">${n === 1 ? `1x de ${P.valor ? brl(P.valor) : "—"} (à vista)` : `${n}x (com acréscimo do parcelamento)`}</option>`).join("");
  }

  function cpfValido(c) {
    c = so(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (const t of [9, 10]) { let s = 0; for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (((s * 10) % 11) % 10 !== +c[t]) return false; }
    return true;
  }

  $("fDados").onsubmit = async (e) => {
    e.preventDefault();
    const erro = (t) => { $("dErro").textContent = t; };
    const corpo = { metodo, ref, tentativa: Math.random().toString(36).slice(2) + Date.now().toString(36), nome: $("dNome").value.trim(), email: $("dEmail").value.trim(), telefone: so($("dFone").value), documento: so($("dDoc").value) };
    if (corpo.nome.split(/\s+/).length < 2) return erro("Digite seu nome completo.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(corpo.email)) return erro("Confira o seu e-mail.");
    if (corpo.telefone.length < 10) return erro("Confira o seu celular com DDD.");
    if (!cpfValido(corpo.documento)) return erro("Confira o seu CPF.");
    if (metodo === "credit_card") {
      const exp = $("cVal").value, cvv = so($("cCvv").value), num = so($("cNum").value), titular = $("cTitular").value.trim();
      if (num.length < 13 || exp.length < 5 || cvv.length < 3 || titular.length < 2) return erro("Confira os dados do cartão.");
      corpo.parcelas = +$("cParc").value || 1;
      $("dBtn").disabled = true;
      try {
        // número, validade, CVV e titular viram token aqui no navegador; o seu servidor só recebe o token e a bandeira
        const naut = await carregaSdk();
        const t = await naut.card.tokenize({ number: num, holder: titular, exp, cvv });
        corpo.cartao = { token: t.token, brand: t.brand };
      } catch (err) {
        $("dBtn").disabled = false;
        return erro(err && err.code === "card_refused" ? "Confira número, validade e código de segurança." : "Não deu para validar o cartão agora. Tente de novo ou pague com Pix.");
      }
    }
    $("dBtn").disabled = true; erro("");
    try {
      const r = await fetch(`${API}/pagar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).then((x) => x.json());
      if (!r.ok) throw new Error(r.mensagem || "Não deu para gerar o pagamento.");
      $("cNum").value = ""; $("cCvv").value = "";
      mostraResultado(r);
    } catch (err) {
      erro(err.message);
      $("dErro").insertAdjacentHTML("beforeend", ` <a href="${linkCheckout()}" target="_top" style="color:inherit">Pagar pelo checkout →</a>`);
    } finally { $("dBtn").disabled = false; }
  };

  // ---------- 3. resultado ----------
  function mostraResultado(r) {
    const c = $("rCard");
    if (r.status === "completed") return sucesso();
    if (r.status === "failed") { c.innerHTML = `<h2>Pagamento não aprovado</h2><p>${r.mensagem || "O banco recusou. Tente outro cartão ou pague com Pix."}</p><button class="btn" id="rTenta">Tentar de novo</button>`; $("rTenta").onclick = () => { fecha(); $("pPag").classList.add("on"); }; fecha(); $("pRes").classList.add("on"); return; }
    if (r.metodo === "pix") {
      c.innerHTML = `<h2>Seu Pix está pronto</h2>
        ${r.pix.qr ? `<img class="pg-qr" alt="QR Code do Pix" src="${r.pix.qr}">` : ""}
        <p style="font-size:13px;margin:0 0 6px">Copie o código e cole no app do seu banco, na opção <b style="font-weight:500">Pix Copia e Cola</b>:</p>
        <textarea class="pg-codigo" id="rCod" readonly>${r.pix.codigo || ""}</textarea>
        <button class="btn cta" id="rCopia">Copiar código Pix</button>
        <div class="pg-espera"><i></i>Aguardando o pagamento…</div>`;
      $("rCopia").onclick = async () => { try { await navigator.clipboard.writeText($("rCod").value); } catch { $("rCod").select(); document.execCommand("copy"); } $("rCopia").textContent = "Código copiado ✓"; };
    } else if (r.metodo === "boleto") {
      const b = r.boleto || {};
      c.innerHTML = `<h2>Seu boleto está pronto</h2>
        ${b.linha ? `<p style="font-size:13px;margin:0 0 6px">Linha digitável:</p><textarea class="pg-codigo" id="rCod" readonly>${b.linha}</textarea><button class="btn" id="rCopia">Copiar linha digitável</button>` : ""}
        ${b.url ? `<a class="btn cta" href="${b.url}" target="_blank" rel="noopener">Abrir boleto</a>` : ""}
        <p style="font-size:13px;opacity:.8;margin-top:12px">Depois que o banco confirmar (até 3 dias úteis), o acesso chega no seu e-mail.</p>`;
      if (b.linha) $("rCopia").onclick = async () => { try { await navigator.clipboard.writeText(b.linha); } catch {} $("rCopia").textContent = "Copiado ✓"; };
    } else {
      c.innerHTML = `<h2>Processando o pagamento…</h2><div class="pg-espera"><i></i>Só um instante</div>`;
    }
    fecha(); $("pRes").classList.add("on");
    if (r.metodo !== "boleto") acompanha(r.id);
  }

  function acompanha(id) {
    clearInterval(vigia);
    const inicio = Date.now();
    vigia = setInterval(async () => {
      if (Date.now() - inicio > 30 * 60 * 1000) return clearInterval(vigia);
      try {
        const r = await fetch(`${API}/status?id=${encodeURIComponent(id)}`).then((x) => x.json());
        if (r.status === "completed") { clearInterval(vigia); sucesso(); }
        if (r.status === "failed") { clearInterval(vigia); mostraResultado({ status: "failed" }); }
      } catch {}
    }, 5000);
  }

  function sucesso() {
    $("rCard").innerHTML = `<div class="pg-ok">✨</div><h2 style="text-align:center">${nomeVideo ? nomeVideo + ", p" : "P"}agamento confirmado!</h2>
      <p style="text-align:center;font-size:14px;opacity:.85">O seu acesso foi enviado para o seu e-mail. Confira também a caixa de spam.</p>
      ${P.obrigado ? `<a class="btn cta" href="${P.obrigado}" target="_top">Continuar</a>` : ""}`;
    fecha(); $("pRes").classList.add("on");
    if (window.onPagamento) window.onPagamento("pago", metodo);
  }
})();
