# Como testar no Chrome

No console da página do vídeo (`video.html`), as variáveis do player são globais: `cena`, `nome`, `audio`, `musica`, `toca(id)`, `depois()`.

Registro do caminho:
```js
window.__log=[]; const _t=toca; toca=id=>{__log.push(['toca',id]); return _t(id)};
document.getElementById('capa').click();
// depois do cartão do nome:
document.getElementById('nome').value='Carla'; document.getElementById('fNome').requestSubmit();
// na pergunta:
document.querySelectorAll('.opc')[0].click();
// no final: document.getElementById('cTit').textContent  → "Carla, ..."
```
Dentro da página de vendas o vídeo está num iframe: `document.querySelector('.video iframe').contentWindow`.

Celular: troque o body por `<iframe src="/" style="width:390px;height:844px">` e tire o print.

Confira: música tocando (`musica.paused === false`), legenda acompanhando, nome falado, as 3 alternativas, botão com as UTMs (`?utm_source=teste`).
