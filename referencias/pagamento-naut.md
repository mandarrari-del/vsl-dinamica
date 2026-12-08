# Pagamento dentro do vídeo (API /v1 da Naut)

Documentação oficial: https://docs.navenaut.com (para agentes: https://docs.navenaut.com/llms.txt). Esta página é o resumo do que o modelo usa; se algo divergir, vale a documentação.

No fim do vídeo a voz pergunta "como você prefere pagar?" e aparecem 3 botões: **Pix**, **Cartão** e **Boleto**. A voz comenta a escolha (cenas `pag_pix`, `pag_credit_card`, `pag_boleto`) e abre o formulário daquela forma. O comprador paga sem sair do vídeo.

```
final (voz) → cartão "como você prefere pagar?" → toca em Pix
  → cena pag_pix (voz: "ótima escolha…") → formulário (nome, e-mail, celular, CPF)
  → servidor cria a cobrança (POST /v1/charges) → QR + copia e cola + "aguardando…"
  → webhook sale.paid → "Carla, pagamento confirmado!" (acesso chega por e-mail)
```

## Peças
| Arquivo | Papel |
|---|---|
| `pagamento.js` | Os cartões de pagamento dentro do vídeo. Não tem chave secreta. No cartão, carrega o SDK oficial da Naut e transforma os dados em token no navegador. |
| `servidor/servidor.mjs` | Node 18+, sem dependências. Serve o site e fala com a Naut: `/api/config`, `/api/pagar`, `/api/status`, `/api/webhook`. |
| `.env` | Chave, produto, oferta e segredo do webhook. Copie de `.env.exemplo`. |
| `cenas.js` → `pagamento` | `metodos`, `valor` (só exibição), `parcelas`, `obrigado`. |

## O que o servidor chama
| Para | Rota da Naut |
|---|---|
| Criar a cobrança (Pix, cartão, boleto) | `POST https://api.navenaut.com/v1/charges` com `Authorization: Bearer $NAUT_API_KEY` e `idempotency-key` (uma por tentativa, até 41 caracteres). Corpo: `productRef`, `method` (`pix`/`card`/`boleto`), `buyer` {`name`, `email`, `phone`, `document`}, `offerRef` (opcional), no cartão `installments` e `card` {`token`, `brand`} |
| Ver se pagou (só sem webhook, no máx. 1 a cada 10 s) | `GET /v1/charges/{chargeId}` → `status`: `pending`, `paid`, `failed`, `cancelled` |
| Saber que pagou | Webhook `sale.paid` (cadastrado no painel), conferido por `x-naut-signature` = `sha256=` + HMAC-SHA256 de `"<x-naut-timestamp>.<corpo cru>"` com o segredo; recusa se o horário passar de 300 s |

Na resposta da cobrança, o Pix vem em `payable.emv` (copia e cola) e `payable.qrImageUrl` (imagem do QR); o boleto em `payable.line` e `payable.payUrl`. Cartão recusado volta **402** `V1_CHARGE_CARD_DECLINED`.

## Como ligar
1. No painel da Naut (dash.navenaut.com): crie o produto (e a oferta, se quiser um preço diferente do base), ligue a área de membros ao produto, crie uma **chave de API de teste** (`naut_test_`) com os escopos `charges:write` e `charges:read` e copie o UUID do produto.
2. `cp .env.exemplo .env` e preencha `NAUT_API_KEY`, `NAUT_PRODUCT_REF` (e `NAUT_OFFER_REF`). **O preço cobrado é o do produto/oferta na Naut**; a página não consegue mudar.
3. Cartão dentro do vídeo: peça ao suporte da Naut a **chave publicável** (`pk_test_`/`pk_live_`) com a origem do seu site cadastrada e ponha em `NAUT_PUBLISHABLE_KEY`. Sem ela, o botão "Cartão" abre o checkout da Naut (`checkout` no `cenas.js`) levando as UTMs.
4. `node servidor/servidor.mjs` → abra `http://localhost:8080`.
5. Publique numa hospedagem que roda Node (Render, Railway, Fly, VPS). Só arquivos estáticos (Vercel/Netlify sem função) **não** servem para este modo; aí o vídeo usa o link `checkout`.
6. No painel → Webhooks: cadastre `https://seu-dominio/api/webhook` (precisa ser https público) com o evento `sale.paid` e ponha o segredo exibido em `NAUT_WEBHOOK_SECRET`. Sem webhook, o servidor consulta a cobrança no máximo a cada 10 s (bom só para teste).
7. Troque para a chave `naut_live_` (e `pk_live_`) e faça uma compra real de valor baixo antes de anunciar.

## Testar
- No sandbox **não existe rota para marcar um Pix como pago**. Teste o Pix até o QR aparecer e use o **reenvio de webhook** do painel para ver a confirmação na tela.
- Cartão no sandbox: Visa aprovado `4539 6206 5992 2097`, Visa negado `4929 2918 9838 0766` (CVV 123, validade 12/2030). Lista completa em https://docs.navenaut.com/guias/cartao-testes-e-erros.

## Regras de segurança
- `NAUT_API_KEY` só no servidor. Nunca no `cenas.js`, no HTML ou no GitHub (`.env` está no `.gitignore`). A chave publicável (`pk_`) pode ir para a página: é feita para isso.
- O número do cartão, a validade, o CVV e o titular **nunca passam pelo seu servidor**: o SDK (`assets.navenaut.com/sdk/card/v1.1.0/naut.js`, com `integrity`) gera um token de uso único (10 min) e o servidor só recebe o token e a bandeira. Se a página tiver Content-Security-Policy, libere os hosts de https://docs.navenaut.com/guias/cartao-csp.
- Cada envio tem a sua `idempotency-key`: repetir o mesmo envio não cobra duas vezes; outra tentativa (outro cartão) gera cobrança nova.
- O webhook pode chegar repetido (o servidor descarta pelo `id`) e traz dados do comprador: nunca registre CPF em log.
- Limite de 8 tentativas por IP a cada 10 min. Arquivos ocultos, scripts e a pasta `servidor/` não são servidos.
- A cobrança avulsa (`/v1/charges`) não tem campo de metadata: as UTMs seguem no link do checkout; para atribuir venda a anúncio, use o Pixel/API de Conversões nas Integrações da Naut.
- Se a API falhar, o formulário mostra o link do checkout hospedado (`checkout` no `cenas.js`).
