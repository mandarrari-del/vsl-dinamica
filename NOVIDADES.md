# Novidades

## 08/12/2026 · pagamento na API /v1 da Naut
- Segue a documentação nova (https://docs.navenaut.com): endereço `api.navenaut.com`, uma chave só (`NAUT_API_KEY`, `naut_test_`/`naut_live_`) no cabeçalho `Authorization: Bearer`.
- Cobrança por `POST /v1/charges` com `idempotency-key` por tentativa; produto e oferta pelo `NAUT_PRODUCT_REF`/`NAUT_OFFER_REF` (o preço é o da Naut, não mais `NAUT_VALOR`).
- Cartão: o SDK oficial transforma os dados em token no navegador; o servidor só recebe token e bandeira. Precisa da chave publicável (`NAUT_PUBLISHABLE_KEY`); sem ela, o botão Cartão abre o checkout da Naut.
- Pix com `payable.emv` e a imagem do QR por URL; boleto com `payable.line`/`payable.payUrl`; formulário pede o celular.
- Webhook `sale.paid` conferido por `x-naut-signature` + `x-naut-timestamp` (janela de 300 s), com descarte de entregas repetidas.
- Saíram `/api/parcelas` e o botão "Simular pagamento" (a API nova não tem tabela de parcelas para cobrança avulsa nem rota de simular Pix).

## 07/12/2026 · pagamento dentro do vídeo (API da Naut)
- No final a voz pergunta "como você prefere pagar?" e a pessoa escolhe Pix, cartão (até 12x, com a tabela de parcelas da Naut) ou boleto.
- Uma fala curta comenta a escolha (`pag_pix`, `pag_credit_card`, `pag_boleto`) e abre o formulário.
- Pix com QR e copia e cola, aguardando o pagamento; confirmação na tela pelo webhook `transaction.paid` (assinatura HMAC conferida).
- Servidor Node sem dependências com a chave secreta, preço fixo no servidor, limite de tentativas, UTMs na metadata e botão "Simular pagamento" com chave de teste.
- `.env.exemplo` com todas as chaves.

## 07/12/2026 · primeira versão
- Player de VSL interativa em HTML: capa com play dourado animado, imagens com movimento, legenda palavra por palavra, cartões de nome, pergunta, continuar e compra.
- Voz natural pela ElevenLabs falando o nome da pessoa (30 nomes), com tempos por palavra.
- Música de fundo sem direito autoral em 3 estilos: piano "lei da atração", mística 432 Hz e 528 Hz.
- Página de vendas com o vídeo dentro (fundo de galáxia, dourado, mobile).
- Scripts: `novo.sh` (cria o projeto), `testar.sh` (confere o que falta) e `fazer-musica.sh`.
