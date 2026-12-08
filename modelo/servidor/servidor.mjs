// Servidor da VSL dinâmica: entrega a página/vídeo e fala com a API /v1 da Naut.
// Documentação: https://docs.navenaut.com (resumo em referencias/pagamento-naut.md).
// A chave de API fica SÓ aqui (arquivo .env na pasta do projeto). Node 18+, sem dependências.
// Uso:  node servidor/servidor.mjs        (abre em http://localhost:8080)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// .env do projeto (não sobrescreve variáveis já definidas no servidor/hospedagem)
const envArq = path.join(RAIZ, ".env");
if (fs.existsSync(envArq)) for (const l of fs.readFileSync(envArq, "utf8").split("\n")) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*([^#]*?)\s*(#.*)?$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const E = process.env;
const NAUT = E.NAUT_BASE || "https://api.navenaut.com";
const CHAVE = E.NAUT_API_KEY || "";                         // naut_test_... ou naut_live_... (escopos charges:write e charges:read)
const PRODUTO = E.NAUT_PRODUCT_REF || "";                   // UUID do produto (painel da Naut)
const OFERTA = E.NAUT_OFFER_REF || "";                      // opcional: UUID ou código do ?offer= (sem ela vale o preço base)
const PK = E.NAUT_PUBLISHABLE_KEY || "";                    // opcional: pk_test_/pk_live_ para cartão dentro do vídeo (pedir ao suporte)
const VALOR = parseInt(E.NAUT_VALOR || "0", 10);            // só para mostrar na tela; quem define o preço é o produto/oferta na Naut
const PARCELAS = Math.min(12, Math.max(1, parseInt(E.NAUT_PARCELAS || "12", 10)));
const TESTE = CHAVE.startsWith("naut_test_");
const PORTA = parseInt(E.PORT || E.PORTA || "8080", 10);

const status = new Map();     // chargeId → completed | failed | pending (preenchido pelo webhook)
const consulta = new Map();   // chargeId → última consulta na Naut (no máximo 1 a cada 10 s)
const pedidos = new Map();    // IP → [horários] (limite de tentativas)
const vistos = new Set();     // ids de webhook já processados (a entrega é "pelo menos uma vez")

async function naut(caminho, opcoes = {}) {
  const r = await fetch(NAUT + caminho, { ...opcoes, headers: { Authorization: `Bearer ${CHAVE}`, "Content-Type": "application/json", ...(opcoes.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, http: r.status, j };
}
const traduz = (s) => (s === "paid" ? "completed" : s === "failed" || s === "cancelled" ? "failed" : s || "pending");
const responde = (res, cod, obj) => { res.writeHead(cod, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
const lerCorpo = (req, limite = 20000) => new Promise((ok, erro) => {
  let b = ""; req.on("data", (c) => { b += c; if (b.length > limite) { erro(new Error("grande")); req.destroy(); } });
  req.on("end", () => ok(b)); req.on("error", erro);
});
function limite(ip) {
  const agora = Date.now(), l = (pedidos.get(ip) || []).filter((t) => agora - t < 10 * 60 * 1000);
  l.push(agora); pedidos.set(ip, l); return l.length > 8;
}
const MSG = {
  V1_CHARGE_CARD_DECLINED: "O banco recusou o cartão. Tente outro cartão ou pague com Pix.",
  V1_CARD_TOKEN_EXPIRED: "Os dados do cartão expiraram. Digite de novo.",
  V1_CARD_TOKEN_ALREADY_USED: "Digite os dados do cartão de novo.",
  V1_CHARGE_REFUSED: "Não deu para aprovar este pagamento. Tente outra forma de pagamento.",
  API_KEY_RATE_LIMITED: "Muitas tentativas agora. Espere um pouco.",
};

async function pagar(req, res) {
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (limite(ip)) return responde(res, 429, { ok: false, mensagem: "Muitas tentativas. Espere alguns minutos." });
  if (!CHAVE || !PRODUTO) return responde(res, 503, { ok: false, mensagem: "Pagamento ainda não configurado." });
  let c; try { c = JSON.parse(await lerCorpo(req)); } catch { return responde(res, 400, { ok: false, mensagem: "Dados inválidos." }); }
  const metodo = { pix: "pix", boleto: "boleto", credit_card: "card" }[c.metodo];
  const ref = String(c.ref || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 20);
  const fone = String(c.telefone || "").replace(/\D/g, "");
  if (!metodo || !ref || !c.email || !c.nome || !c.documento || fone.length < 10) return responde(res, 400, { ok: false, mensagem: "Preencha todos os campos." });
  const corpo = {
    productRef: PRODUTO, method: metodo,
    buyer: {
      name: String(c.nome).slice(0, 120), email: String(c.email).slice(0, 160),
      phone: "+" + (fone.length <= 11 ? "55" + fone : fone), document: String(c.documento).replace(/\D/g, ""),
    },
  };
  if (OFERTA) corpo.offerRef = OFERTA;
  if (metodo === "card") {
    if (!PK || !c.cartao?.token) return responde(res, 400, { ok: false, mensagem: "Cartão indisponível aqui." });
    corpo.installments = Math.min(PARCELAS, Math.max(1, parseInt(c.parcelas, 10) || 1));
    corpo.card = { token: String(c.cartao.token).slice(0, 200) };
    if (c.cartao.brand) corpo.card.brand = String(c.cartao.brand).toLowerCase().slice(0, 20);
  }
  // uma chave por tentativa (máx. 41 caracteres): repetir o mesmo envio não cobra duas vezes, outra tentativa gera cobrança nova
  const chaveIdem = (ref + "-" + (String(c.tentativa || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 20) || crypto.randomUUID().slice(0, 20))).slice(0, 41);
  // nunca registrar o corpo (tem dados do comprador)
  const { ok, http: cod, j } = await naut("/v1/charges", { method: "POST", body: JSON.stringify(corpo), headers: { "idempotency-key": chaveIdem } });
  if (!ok) {
    if (cod === 402) return responde(res, 200, { ok: true, status: "failed", metodo: c.metodo, mensagem: MSG.V1_CHARGE_CARD_DECLINED });
    return responde(res, 400, { ok: false, mensagem: MSG[j?.code] || "Não deu para gerar o pagamento." });
  }
  const st = traduz(j.status); status.set(j.chargeId, st);
  const p = j.payable || {};
  const r = { ok: true, id: j.chargeId, status: st, metodo: c.metodo, teste: TESTE };
  if (metodo === "pix") r.pix = { codigo: p.emv || "", qr: p.qrImageUrl || "" };
  if (metodo === "boleto") r.boleto = { linha: p.line || "", url: p.payUrl || "" };
  return responde(res, 201, r);
}

async function verStatus(req, res, q) {
  const id = String(q.get("id") || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
  const salvo = status.get(id);
  if (salvo && salvo !== "pending") return responde(res, 200, { status: salvo });
  // Sem webhook (ex.: testando no computador), consulta a cobrança no máximo a cada 10 s
  if (!E.NAUT_WEBHOOK_SECRET && CHAVE && id && id !== "teste" && Date.now() - (consulta.get(id) || 0) > 10000) {
    consulta.set(id, Date.now());
    const { ok, j } = await naut(`/v1/charges/${encodeURIComponent(id)}`);
    if (ok && j.status) { const st = traduz(j.status); status.set(id, st); return responde(res, 200, { status: st }); }
  }
  return responde(res, 200, { status: salvo || "pending" });
}

// Webhook da Naut: cadastre no painel (Webhooks) a URL https://seu-dominio/api/webhook com o evento sale.paid
function assinaturaOk(bruto, h) {
  const ts = String(h["x-naut-timestamp"] || ""), sig = String(h["x-naut-signature"] || "");
  if (!ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const esperado = "sha256=" + crypto.createHmac("sha256", E.NAUT_WEBHOOK_SECRET).update(`${ts}.${bruto}`).digest("hex");
  const a = Buffer.from(sig), b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function webhook(req, res) {
  const bruto = await lerCorpo(req, 200000).catch(() => "");
  if (!E.NAUT_WEBHOOK_SECRET || !assinaturaOk(bruto, req.headers)) return responde(res, 401, { ok: false });
  let ev; try { ev = JSON.parse(bruto); } catch { return responde(res, 400, { ok: false }); }
  if (ev.id && vistos.has(ev.id)) return responde(res, 200, { ok: true });
  if (ev.id) vistos.add(ev.id);
  const d = ev.data || {};
  const st = ev.event === "sale.paid" ? "completed" : ev.event === "charge.cancelled" ? "failed" : null;
  if (d.chargeId && st) status.set(String(d.chargeId), st);
  return responde(res, 200, { ok: true });
}

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
function arquivo(req, res, caminho) {
  let rel = decodeURIComponent(caminho); if (rel.endsWith("/")) rel += "index.html";
  const alvo = path.resolve(RAIZ, "." + rel);
  const relativo = path.relative(RAIZ, alvo).split(path.sep);
  // fora da pasta, arquivos ocultos (.env), o próprio servidor e scripts não são servidos
  if (!alvo.startsWith(RAIZ + path.sep) || relativo.some((p) => p.startsWith(".")) || relativo[0] === "servidor" || /\.(py|mjs|sh|md)$/.test(alvo))
    { res.writeHead(404); return res.end(); }
  fs.stat(alvo, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); return res.end("não encontrado"); }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(alvo).toLowerCase()] || "application/octet-stream", "Content-Length": st.size });
    fs.createReadStream(alvo).pipe(res);
  });
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  try {
    if (u.pathname === "/api/pagar" && req.method === "POST") return await pagar(req, res);
    if (u.pathname === "/api/status") return await verStatus(req, res, u.searchParams);
    if (u.pathname === "/api/webhook" && req.method === "POST") return await webhook(req, res);
    // o que a página pode saber: a chave publicável é pública por natureza; a chave de API nunca sai daqui
    if (u.pathname === "/api/config") return responde(res, 200, { ok: !!(CHAVE && PRODUTO), cartao: !!PK, pk: PK, parcelas: PARCELAS, valor: VALOR, teste: TESTE });
    if (u.pathname.startsWith("/api/")) return responde(res, 404, { ok: false });
    return arquivo(req, res, u.pathname);
  } catch (e) { console.error("erro:", e.message); return responde(res, 500, { ok: false, mensagem: "Erro no servidor." }); }
}).listen(PORTA, () => console.log(`VSL no ar: http://localhost:${PORTA}  ·  Naut ${CHAVE ? (TESTE ? "MODO TESTE" : "produção") : "SEM CHAVE"} · cartão no vídeo: ${PK ? "sim" : "não (vai para o checkout)"}`));
