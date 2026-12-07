// Servidor da VSL interativa: entrega a página/vídeo e fala com a API da Naut.
// A chave secreta fica SÓ aqui (arquivo .env na pasta do projeto). Node 18+, sem dependências.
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
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const E = process.env;
const NAUT = E.NAUT_BASE || "https://navenaut.com/api/public/v1";
const VALOR = parseInt(E.NAUT_VALOR || "0", 10);            // em centavos; quem decide o preço é o servidor, nunca a página
const TESTE = (E.NAUT_SECRET_KEY || "").startsWith("sk_test_");
const PORTA = parseInt(E.PORT || E.PORTA || "8080", 10);
const chaves = () => ({ "X-Public-Key": E.NAUT_PUBLIC_KEY, "X-Secret-Key": E.NAUT_SECRET_KEY, "Content-Type": "application/json" });

const status = new Map();     // ref/paymentId → status (preenchido pelo webhook)
const consulta = new Map();   // paymentId → última consulta na Naut (limite de 1 a cada 10 s)
const pedidos = new Map();    // IP → [horários] (limite de tentativas)

async function naut(caminho, opcoes = {}) {
  const r = await fetch(NAUT + caminho, { ...opcoes, headers: { ...chaves(), ...(opcoes.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.success !== false, j };
}
const responde = (res, cod, obj) => { res.writeHead(cod, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
const lerCorpo = (req, limite = 20000) => new Promise((ok, erro) => {
  let b = ""; req.on("data", (c) => { b += c; if (b.length > limite) { erro(new Error("grande")); req.destroy(); } });
  req.on("end", () => ok(b)); req.on("error", erro);
});
function limite(ip) {
  const agora = Date.now(), l = (pedidos.get(ip) || []).filter((t) => agora - t < 10 * 60 * 1000);
  l.push(agora); pedidos.set(ip, l); return l.length > 8;
}

async function pagar(req, res) {
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (limite(ip)) return responde(res, 429, { ok: false, mensagem: "Muitas tentativas. Espere alguns minutos." });
  if (!E.NAUT_SECRET_KEY || !VALOR) return responde(res, 503, { ok: false, mensagem: "Pagamento ainda não configurado." });
  let c; try { c = JSON.parse(await lerCorpo(req)); } catch { return responde(res, 400, { ok: false, mensagem: "Dados inválidos." }); }
  const metodo = ["pix", "credit_card", "boleto"].includes(c.metodo) ? c.metodo : null;
  const ref = String(c.ref || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);
  if (!metodo || !ref || !c.email || !c.nome || !c.documento) return responde(res, 400, { ok: false, mensagem: "Preencha todos os campos." });
  const utm = Object.fromEntries(Object.entries(c.utm || {}).slice(0, 12).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 200)]));
  const corpo = {
    paymentMethod: metodo, amount: VALOR,
    customerData: { name: String(c.nome).slice(0, 120), email: String(c.email).slice(0, 160), document: String(c.documento).replace(/\D/g, "") },
    metadata: { ref, origem: "vsl-interativa", ...utm },
    // um id por tentativa: repetir o mesmo envio não cobra duas vezes, mas tentar outro cartão gera cobrança nova
    requestId: ref + "-" + (String(c.tentativa || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 32) || crypto.randomUUID()),
  };
  if (E.NAUT_PRODUCT_ID) corpo.productId = E.NAUT_PRODUCT_ID;
  if (E.NAUT_OFFER_ID) corpo.offerId = E.NAUT_OFFER_ID;
  if (metodo === "credit_card") {
    const k = c.cartao || {};
    corpo.cardData = { number: String(k.number || "").replace(/\D/g, ""), holderName: String(k.holderName || ""), expiryMonth: String(k.expiryMonth || ""), expiryYear: String(k.expiryYear || ""), cvv: String(k.cvv || "").replace(/\D/g, "") };
    corpo.installments = Math.min(12, Math.max(1, parseInt(c.parcelas, 10) || 1));
  }
  // nunca registrar o corpo (tem dados de cartão)
  const { ok, j } = await naut("/payments/create", { method: "POST", body: JSON.stringify(corpo), headers: { "X-Request-Id": corpo.requestId } });
  if (!ok) return responde(res, 400, { ok: false, mensagem: j?.error?.message || "Não deu para gerar o pagamento." });
  const d = j.data || {}, pd = d.paymentDetails || {};
  status.set(d.paymentId, d.status); status.set(ref, d.status);
  const r = { ok: true, id: d.paymentId, status: d.status, metodo, teste: TESTE };
  if (metodo === "pix") r.pix = { codigo: pd.copyPasteCode || pd.qrCode || "", qrBase64: pd.qrCodeBase64 || "", expira: pd.expiresAt || "" };
  if (metodo === "boleto") r.boleto = {
    url: pd.boletoUrl || pd.url || pd.pdfUrl || pd.pdf || pd.link || "",
    linha: pd.digitableLine || pd.linhaDigitavel || pd.barcode || pd.barCode || pd.line || "",
  };
  if (metodo === "credit_card" && d.status === "failed") r.mensagem = "O banco recusou o cartão.";
  return responde(res, 201, r);
}

async function verStatus(req, res, q) {
  const id = String(q.get("id") || ""), ref = String(q.get("ref") || "");
  const salvo = status.get(ref) === "completed" ? "completed" : status.get(id);
  if (salvo && salvo !== "pending") return responde(res, 200, { status: salvo });
  // Sem webhook (ex.: testando no computador), consulta a Naut no máximo a cada 10 s por pagamento
  if (!E.NAUT_WEBHOOK_SECRET && id && Date.now() - (consulta.get(id) || 0) > 10000) {
    consulta.set(id, Date.now());
    const { ok, j } = await naut("/payments/status", { method: "POST", body: JSON.stringify({ paymentId: id }) });
    if (ok && j.data?.status) { status.set(id, j.data.status); return responde(res, 200, { status: j.data.status }); }
  }
  return responde(res, 200, { status: salvo || "pending" });
}

async function webhook(req, res) {
  const bruto = await lerCorpo(req, 200000).catch(() => "");
  if (E.NAUT_WEBHOOK_SECRET) {
    const esperado = crypto.createHmac("sha256", E.NAUT_WEBHOOK_SECRET).update(bruto).digest("hex");
    const veio = String(req.headers["x-webhook-signature"] || "").replace(/^sha256=/, "");
    const a = Buffer.from(esperado), b = Buffer.from(veio);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return responde(res, 401, { ok: false });
  }
  let ev; try { ev = JSON.parse(bruto); } catch { return responde(res, 400, { ok: false }); }
  const d = ev.data || {}, tipo = ev.event || ev.type || "";
  const st = tipo === "transaction.paid" ? "completed" : tipo === "transaction.failed" ? "failed" : (d.status === "paid" ? "completed" : d.status);
  for (const k of [d.metadata?.ref, d.paymentId, d.transactionId, d.publicId]) if (k && st) status.set(String(k), st);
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
    if (u.pathname === "/api/parcelas") {
      if (!VALOR) return responde(res, 200, { ok: false });
      const { ok, j } = await naut(`/payments/installments?amount=${VALOR}`);
      return responde(res, 200, ok ? { ok: true, parcelas: j.data?.installments || j.data?.items || j.data || [] } : { ok: false });
    }
    if (u.pathname === "/api/simular" && req.method === "POST") {
      if (!TESTE) return responde(res, 403, { ok: false });
      const { id } = JSON.parse(await lerCorpo(req));
      const { ok } = await naut(`/testing/simulate_pix_paid/${encodeURIComponent(id)}`, { method: "POST" });
      return responde(res, 200, { ok });
    }
    if (u.pathname.startsWith("/api/")) return responde(res, 404, { ok: false });
    return arquivo(req, res, u.pathname);
  } catch (e) { console.error("erro:", e.message); return responde(res, 500, { ok: false, mensagem: "Erro no servidor." }); }
}).listen(PORTA, () => console.log(`VSL no ar: http://localhost:${PORTA}  ·  Naut ${TESTE ? "MODO TESTE" : "produção"} · valor ${VALOR} centavos`));
