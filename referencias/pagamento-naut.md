# Pagamento dentro do vídeo (API da Naut)

No fim do vídeo a voz pergunta "como você prefere pagar?" e aparecem 3 botões: **Pix**, **Cartão** e **Boleto**. A voz comenta a escolha (cenas `pag_pix`, `pag_credit_card`, `pag_boleto`) e abre o formulário daquela forma. O comprador paga sem sair do vídeo.

```
final (voz) → cartão "como você prefere pagar?" → toca em Pix
  → cena pag_pix (voz: "ótima escolha…") → formulário (nome, e-mail, CPF)
  → servidor cria o Pix na Naut → QR/copia e cola + "aguardando…"
  → webhook transaction.paid → "Carla, pagamento confirmado!" (acesso chega por e-mail)
```

## Peças
| Arquivo | Papel |
|---|---|
| `pagamento.js` | Os cartões de pagamento dentro do vídeo (não tem chave nenhuma). |
| `servidor/servidor.mjs` | Node 18+, sem dependências. Serve o site e fala com a Naut: `/api/pagar`, `/api/parcelas`, `/api/status`, `/api/webhook`, `/api/simular` (só com chave de teste). |
| `.env` | Chaves e preço. Copie de `.env.exemplo`. |
| `cenas.js` → `pagamento` | `metodos`, `valor` (só exibição), `parcelas`, `obrigado`. |

## Como ligar
1. Na Naut: crie o produto e a oferta, ligue a área de membros ao produto e gere as chaves da API (comece com `pk_test_`/`sk_test_`).
2. `cp .env.exemplo .env` e preencha. **O preço cobrado é o `NAUT_VALOR` do servidor**; a página não consegue mudar.
3. `node servidor/servidor.mjs` → abra `http://localhost:8080`. Em modo teste aparece o botão "Simular pagamento" no Pix.
4. Publique numa hospedagem que roda Node (Render, Railway, Fly, VPS). Só arquivos estáticos (Vercel/Netlify sem função) **não** servem para este modo; aí o vídeo usa o link `checkout`.
5. Crie o webhook na Naut para `https://seu-dominio/api/webhook` com o evento `transaction.paid` e ponha o segredo em `NAUT_WEBHOOK_SECRET`. Sem webhook, o servidor consulta o status na Naut no máximo a cada 10 s (bom só para teste).
6. Troque para as chaves `live` e faça uma compra real de R$ 1,00 antes de anunciar.

## Regras de segurança
- `X-Secret-Key` só no servidor. Nunca no `cenas.js`, no HTML ou no GitHub (`.env` está no `.gitignore`).
- Cartão passa pelo seu servidor até a Naut: só com **HTTPS**, nunca registrar o corpo da requisição em log. Se não quiser lidar com isso, use `metodos: ["pix", "boleto"]` e deixe cartão pelo checkout hospedado.
- Cada envio tem um id próprio (`requestId`): repetir o mesmo envio não cobra duas vezes.
- Limite de 8 tentativas por IP a cada 10 min. Arquivos ocultos, scripts e a pasta `servidor/` não são servidos.
- UTMs do anúncio vão em `metadata` da cobrança (e voltam no webhook) junto com `origem: "vsl-interativa"`.
- Se a API falhar, o formulário mostra o link do checkout hospedado (`checkout` no `cenas.js`).
