// Roteiro "lista": a gravação (quando há), um título, itens que se preenchem no tempo da fala e uma chamada final.
// dados: { titulo, destaque, itens: [{texto, em}], chamada, gravacao: {arquivo, duracao} | null }
// pele:  { cena: "fatia" | "papel" | "caderno" | "escuro" | "borda" | "claro",
//          numero: "circulo" | "barra" | "numero" | "caixa" | "check" | "ponto" | "nenhum", peso: 700 | 800, realce: true | false }
//   fatia:   a gravação numa fatia do quadro e a lista sobre o escuro; o item entra e acende.
//   papel:   fundo claro, sem rosto (só a voz); o item da vez ganha marca-texto e depois é riscado; barra de progresso.
//   caderno: folha quadriculada, bloco de notas com fita, caixinha marcada à mão; o rosto como foto colada.
//   escuro:  cartão de borda fina sobre o escuro, onda de som; o rosto numa faixa.
//   borda:   cor chapada, cartão de borda grossa com sombra dura; o rosto numa moldura preta.
//   claro:   abre com o rosto cheio e o título; o rosto encolhe para um cartão no canto e entra o cartão da lista.
import { ajustar, esc, gravacao, letra, linhasDe, moldura } from "../base.mjs";

// O que o Claude preenche a partir do pedido e da transcrição, antes de montar.
export const preparo = `titulo: o do pedido; se o pedido disser "automático", a frase que resume a fala, em até 6 palavras. destaque: a palavra mais forte do título.
itens: as linhas do pedido, na ordem; "em" é o segundo em que a pessoa começa a dizer cada uma, lido na transcrição. De 2 a 6 itens, até 28 letras cada.
chamada: a do pedido. gravacao.duracao: a duração do arquivo, em segundos.`;

const CENAS = ["fatia", "papel", "caderno", "escuro", "borda", "claro"];
const tique = (cor) => `<svg viewBox="0 0 20 20"><path class="tq" d="M4.5 10.5 8.5 14.5 15.5 5.5" fill="none" stroke="${cor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="20" stroke-dashoffset="20"/></svg>`;

export function montar({ r, tema, pele, dados }) {
  if (!Array.isArray(dados.itens) || dados.itens.length < 2 || dados.itens.length > 6) throw new Error("o roteiro lista pede de 2 a 6 itens");
  const cena = pele.cena || "fatia";
  if (!CENAS.includes(cena)) throw new Error(`o roteiro lista não conhece a cena "${cena}"`);
  const { px, deitado, u, w, h } = r, g = dados.gravacao, n = dados.itens.length;
  const aoLado = deitado || h / w < 1.1;   // nas cenas de cartão, o quadrado também põe o rosto ao lado
  if (cena !== "fatia" && !g) throw new Error("este estilo de lista pede a sua gravação");
  const ultimo = Math.max(...dados.itens.map((i) => i.em));
  const duracao = g ? g.duracao : Math.max(5, +(ultimo + 2.6).toFixed(2));
  const passa = cena === "fatia" ? "acende" : cena === "papel" ? "risca" : "marca";
  const tinta = cena === "fatia" || cena === "escuro" ? tema.claro : tema.escuro;

  // Onde fica cada coisa, em unidades u (1% do lado menor): V é o vídeo, C a área da lista, O a onda de som.
  // Na cena "fatia" a gravação ocupa uma fatia: o lado esquerdo no formato deitado, o topo nos outros, e a fatia do topo
  // encolhe quando o quadro é mais baixo. Nas cenas de cartão o rosto vai para baixo (ou para o lado, no deitado).
  const W = w / u, H = h / u, m = 5;
  const fatia = !g ? 0 : deitado ? 40 : h / w >= 1.6 ? 46 : h / w >= 1.2 ? 38 : 32;
  const emLinha = cena === "fatia" && deitado && !g;   // sem gravação e deitado: título de um lado, lista do outro
  let V = null, C, O = null;
  if (cena === "fatia") C = !g ? { x: 0, y: 0, w: W, h: H } : deitado ? { x: W * fatia / 100, y: 0, w: W * (1 - fatia / 100), h: H } : { x: 0, y: H * fatia / 100, w: W, h: H * (1 - fatia / 100) };
  else if (cena === "papel") C = { x: 0, y: 0, w: W, h: H };
  else if (aoLado) {
    if (cena === "escuro") { const vw = W * (deitado ? 0.38 : 0.32); V = { x: 0, y: 0, w: vw, h: H }; O = { x: vw + m, y: H - m - 5, w: W - vw - 2 * m, h: 5 }; C = { x: vw + m, y: m, w: W - vw - 2 * m, h: H - 2 * m - 8 }; }
    else if (cena === "caderno") { const vw = W * (deitado ? 0.33 : 0.3); V = { x: m + 2, y: H * 0.15, w: vw, h: H * 0.7 }; C = { x: vw + 2 * m + 4, y: m + 2, w: W - vw - 3 * m - 6, h: H - 2 * m - 4 }; }
    else if (cena === "borda") { const vw = W * (deitado ? 0.36 : 0.3); V = { x: m, y: m, w: vw, h: H - 2 * m - 2 }; C = { x: vw + 2 * m + 2, y: m, w: W - vw - 3 * m - 4, h: H - 2 * m - 2 }; }
    else { const vw = W * (deitado ? 0.24 : 0.3); V = { x: W - m - vw, y: m, w: vw, h: H - 2 * m }; C = { x: m, y: m, w: W - 3 * m - vw, h: H - 2 * m }; }
  } else {
    const vh = H * 0.31;
    if (cena === "escuro") { V = { x: 0, y: H - vh - m, w: W, h: vh + m }; O = { x: m, y: H - vh - m - 7, w: W - 2 * m, h: 5 }; C = { x: m, y: m + 2, w: W - 2 * m, h: H - vh - 3 * m - 9 }; }
    else if (cena === "caderno") { const vw = Math.min(W - 2 * m - 10, vh * 1.35); V = { x: (W - vw) / 2, y: H - m - vh - 1, w: vw, h: vh - 2 }; C = { x: m + 1, y: m + 3, w: W - 2 * m - 2, h: H - vh - 3 * m - 5 }; }
    else if (cena === "borda") { V = { x: m + 1, y: H - m - vh, w: W - 2 * m - 3, h: vh - 2 }; C = { x: m, y: m + 2, w: W - 2 * m - 2, h: H - vh - 3 * m - 3 }; }
    else { const vw = Math.min(W * 0.42, vh * 0.62); V = { x: W - m - vw, y: H - m - vh, w: vw, h: vh }; C = { x: m, y: m + 2, w: W - 2 * m, h: H - vh - 3 * m - 2 }; }
  }
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;

  // As margens de dentro e os tamanhos de partida do título e do item; o ajuste encolhe ou cresce até caber.
  const pad = { caderno: 5.5, escuro: 4.5, borda: 4.5, claro: 5 }[cena];
  const P = cena === "fatia" ? { t: 4, l: 6, r: 6, b: dados.chamada ? 12 : 5 } : cena === "papel" ? { t: 9, l: 9, r: 9, b: 11 } : { t: pad, l: pad + (cena === "caderno" ? 2.5 : 0), r: pad, b: pad };
  const util = C.w - P.l - P.r;
  const [T, I] = { fatia: g ? [6.4, 4.6] : [9, 6], papel: [8, 6], caderno: [7.4, 5.6], escuro: [5.6, 5], borda: [5.6, 5.4], claro: [5.2, 5.2] }[cena];
  const temMarca = pele.numero !== "nenhum";
  const larguraTitulo = emLinha ? util * 0.42 : util, larguraLista = emLinha ? util * 0.52 : util;
  const noFluxo = cena !== "fatia" && !!dados.chamada;   // nas cenas de cartão a chamada fica dentro do cartão
  const ch = dados.chamada ? Math.min(4.2, util / (String(dados.chamada).length * 0.72)) : 0;
  const barra = cena === "borda" ? 0.9 : cena === "caderno" ? 0.5 : 0;   // o que o título ocupa a mais: a barra preta, a linha de baixo
  const folga = cena === "fatia" ? 1 : 0.88;   // nas cenas de cartão a letra é mais pesada e o item tem realce: a conta de linhas fica mais larga
  const alturaCom = (f) => {
    const titulo = linhasDe(dados.titulo, T * f, (larguraTitulo - (cena === "borda" ? T * f * 1.2 : 0)) * folga) * T * f * 1.06 + barra * T * f;
    const texto = (larguraLista - (temMarca ? I * f * 1.5 + 3 : 0)) * folga;
    const lista = dados.itens.reduce((s, it) => s + Math.max(I * f * 1.5, linhasDe(it.texto, I * f, texto) * I * f * 1.2), 0) + (n - 1) * I * f * 0.45;
    return emLinha ? Math.max(titulo, lista) : titulo + I * f * 0.9 + lista + (noFluxo ? ch * 1.2 + I * f * 0.9 : 0);
  };
  const f = ajustar(alturaCom, C.h - P.t - P.b, cena === "fatia" ? {} : { min: 0.5 });   // no cartão do quadrado, com tudo no limite, a letra desce mais um pouco
  const t = T * f, i = I * f, mk = i * 1.5;

  const titulo = esc(dados.titulo).replace(esc(dados.destaque || "\u0000"), `<b>${esc(dados.destaque || "")}</b>`);
  const marca = (k) => ({ circulo: `<span class="n circulo">${k}</span>`, barra: `<span class="n barra">${k}</span>`, numero: `<span class="n numero">${k}.</span>`,
    caixa: `<span class="n caixa">${tique(cena === "borda" ? tema.claro : tema.principal)}</span>`, check: `<span class="n check">${tique(tema.principal)}</span>`, ponto: `<span class="n ponto"></span>` })[pele.numero] || "";

  // A abertura da cena "claro": o rosto cheio com o título, até o rosto encolher para o canto.
  const encolhe = cena === "claro" ? Math.max(0.25, Math.min(1.2, Math.min(...dados.itens.map((it) => it.em)) - 0.35)) : 0;
  const A = cena === "claro" ? 6.4 * ajustar((k) => linhasDe(dados.titulo, 6.4 * k, W - 26) * 6.4 * k * 1.1, H * 0.2, { max: 1.2, min: 0.5 }) : 0;

  const video = cena === "fatia" ? (deitado ? `position:absolute;left:0;top:0;width:${fatia}%;height:100%;object-fit:cover` : `position:absolute;left:0;top:0;width:100%;height:${fatia}%;object-fit:cover`)
    : cena === "papel" ? `position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover`
    : cena === "claro" ? `position:absolute;left:0px;top:0px;width:${w}px;height:${h}px;object-fit:cover;border:0px solid ${tema.claro};z-index:1`
    : `position:absolute;${ret(V)};object-fit:cover;` + { caderno: `border:${px(1.3)} solid ${tema.claro};border-bottom-width:${px(3.6)};transform:rotate(-2deg);box-shadow:0 ${px(0.8)} ${px(2.6)} rgba(0,0,0,.3)`,
        borda: `border:${px(1)} solid ${tema.escuro};box-shadow:${px(1.6)} ${px(1.6)} 0 ${tema.escuro}`,
        escuro: aoLado ? `border-right:${px(0.4)} solid ${tema.principal}` : `border-top:${px(0.4)} solid ${tema.principal}` }[cena];
  const lista = `<div id="titulo" data-conferir="titulo">${titulo}</div>
<div id="lista">${dados.itens.map((it, k) => `<div class="it" id="it${k}">${marca(k + 1)}<span class="t" data-conferir="item${k + 1}">${esc(it.texto)}</span></div>`).join("")}</div>`;
  const chamada = dados.chamada ? `<div id="chamada" data-conferir="chamada">${esc(dados.chamada)}</div>` : "";
  const palco = `<div id="palco" data-caixa="área da lista"><div id="cartao">${lista}${noFluxo ? chamada : ""}</div></div>`;
  const onda = O ? `<div id="onda">${Array.from({ length: 36 }, (_, k) => `<i style="height:${(22 + 78 * Math.abs(Math.sin(k * 1.7 + 0.6))).toFixed(0)}%;background:${k > 11 && k < 24 ? tema.principal : tema.cinza}"></i>`).join("")}</div>` : "";
  const corpo = cena === "fatia" ? `${gravacao(g, video)}\n${palco}\n${chamada}`
    : cena === "papel" ? `${gravacao(g, video)}<div id="fundo"></div>\n${palco}\n<div id="trilho"><div id="prog"></div></div>`
    : `<div id="fundo"></div>${gravacao(g, video)}${cena === "caderno" ? `<div id="fita"></div>` : ""}${onda}
${cena === "claro" ? `<div id="abre" data-conferir="abertura">${titulo}</div>` : ""}${palco}`;

  const fundo = { papel: `background:${tema.claro}`,
    caderno: `background-color:${tema.claro};background-image:linear-gradient(rgba(0,0,0,.08) ${px(0.14)}, transparent ${px(0.14)}),linear-gradient(90deg, rgba(0,0,0,.08) ${px(0.14)}, transparent ${px(0.14)});background-size:${px(4)} ${px(4)}`,
    escuro: `background:radial-gradient(ellipse at 50% 0%, ${tema.principal}44, transparent 62%), ${tema.escuro}`,
    borda: `background:${tema.secundaria}`,
    claro: `background:linear-gradient(165deg, ${tema.claro} 35%, ${tema.principal}66 100%)` }[cena] || "";
  const cartao = { caderno: `background:${tema.claro} linear-gradient(90deg, transparent ${px(4.4)}, ${tema.principal}77 ${px(4.4)}, ${tema.principal}77 ${px(4.6)}, transparent ${px(4.6)});border:${px(0.15)} solid rgba(0,0,0,.2);box-shadow:0 ${px(0.8)} ${px(2.4)} rgba(0,0,0,.16)`,
    escuro: `background:rgba(255,255,255,.05);border:${px(0.15)} solid rgba(255,255,255,.24);border-radius:${px(1.6)}`,
    borda: `background:${tema.claro};border:${px(0.9)} solid ${tema.escuro};box-shadow:${px(1.6)} ${px(1.6)} 0 ${tema.escuro};border-radius:${px(1)}`,
    claro: `background:${tema.claro};border-radius:${px(3)};box-shadow:0 ${px(1.2)} ${px(4)} rgba(0,0,0,.16)` }[cena];
  const letraDoTitulo = { fatia: `color:${tema.claro};font-weight:${pele.peso || 800};letter-spacing:-0.02em`,
    papel: `color:${tema.escuro};font-weight:700;letter-spacing:-0.02em;text-align:center`,
    caderno: `color:${tema.escuro};font-family:${letra(tema, true)};font-style:italic;font-weight:400;padding-bottom:${px(t * 0.3)};border-bottom:${px(0.15)} solid rgba(0,0,0,.22)`,
    escuro: `color:${tema.claro};font-weight:700;letter-spacing:-0.01em`,
    borda: `color:${tema.claro};background:${tema.escuro};font-weight:800;padding:${px(t * 0.35)} ${px(t * 0.55)};border-radius:${px(0.6)}`,
    claro: `color:${tema.principal};font-weight:800;letter-spacing:-0.01em` }[cena];
  const realce = passa === "risca" || pele.realce;
  const estilo = `${cena === "fatia" ? "" : `#fundo { position:absolute; inset:0; ${fundo}; }`}
#palco { position:absolute; ${ret(C)}; display:${cena === "claro" ? "none" : "flex"}; flex-direction:${emLinha ? "row" : "column"}; align-items:${emLinha ? "center" : "stretch"}; justify-content:center; z-index:2; ${cartao ? "" : `gap:${px(emLinha ? util * 0.06 : i * 0.9)}; padding:${px(P.t)} ${px(P.r)} ${px(P.b)} ${px(P.l)};`} }
#cartao { ${cartao ? `position:relative; display:flex; flex-direction:column; gap:${px(i * 0.9)}; padding:${px(P.t)} ${px(P.r)} ${px(P.b)} ${px(P.l)}; ${cartao};` : "display:contents;"} }
#titulo { ${letraDoTitulo}; font-size:${px(t)}; line-height:1.06; width:${emLinha ? "42%" : "100%"}; flex:none; overflow-wrap:anywhere; }
#titulo b { color:${cena === "claro" ? tema.escuro : tema.principal}; font-weight:inherit; ${cena === "papel" ? `font-family:${letra(tema, true)}; font-style:italic; font-weight:400;` : ""} }
#lista { display:flex; flex-direction:column; gap:${px(i * 0.45)}; width:${emLinha ? "52%" : "100%"}; flex:none; }
.it { display:flex; align-items:center; gap:${px(3)}; color:${tinta}; font-weight:${cena === "caderno" ? 400 : cena === "borda" ? 800 : 700}; font-size:${px(i)}; line-height:1.2; opacity:${passa === "acende" ? 0 : passa === "marca" ? 0.38 : 1}; ${cena === "caderno" ? `font-family:${letra(tema, true)}; font-style:italic;` : ""} }
.t { min-width:0; overflow-wrap:anywhere; ${realce ? `padding:0 ${px(i * 0.2)}; border-radius:${px(i * 0.12)};` : ""} ${passa === "risca" ? "opacity:0;" : ""} }
.n { display:inline-flex; align-items:center; justify-content:center; flex:none; font-size:${px(i * 0.74)}; line-height:1; }
.n svg { width:86%; height:86%; }
.n.circulo { width:${px(mk)}; height:${px(mk)}; border-radius:50%; border:${px(Math.max(0.35, i * 0.1))} solid ${tema.claro}; }
.n.barra { width:${px(1.2)}; height:${px(mk)}; background:${tema.principal}; color:transparent; }
.n.numero { width:${px(mk)}; justify-content:flex-start; font-weight:800; font-size:${px(i)}; opacity:0.4; }
.n.caixa { width:${px(i * 1.05)}; height:${px(i * 1.05)}; border:${px(Math.max(0.3, i * 0.08))} solid ${tinta}; border-radius:${px(i * 0.14)}; ${cena === "borda" ? `background:${tema.cinza};` : ""} }
.n.check { width:${px(i * 1.1)}; height:${px(i * 1.1)}; border-radius:50%; border:${px(Math.max(0.3, i * 0.08))} solid ${tema.principal}; }
.n.ponto { width:${px(i * 0.62)}; height:${px(i * 0.62)}; margin:0 ${px(i * 0.2)}; border-radius:50%; background:${tema.principal}; }
#chamada { ${noFluxo ? `font-size:${px(ch)}; color:${tinta}; ${cena === "caderno" ? `font-family:${letra(tema, true)}; font-style:italic; font-weight:400;` : "font-weight:700;"}` : `position:absolute; left:${g && deitado ? fatia + "%" : "0"}; right:0; bottom:${px(4.5)}; color:${tema.claro}; font-weight:700; font-size:${px(4.4)};`} text-align:center; line-height:1.1; opacity:0; }
${cena === "papel" ? `#trilho { position:absolute; left:${px(9)}; right:${px(9)}; bottom:${px(5.5)}; height:${px(0.6)}; background:rgba(0,0,0,.14); z-index:2; }
#prog { width:100%; height:100%; background:${tema.principal}; transform-origin:0 50%; transform:scaleX(0); }` : ""}
${cena === "caderno" ? `#fita { position:absolute; left:${px(V.x + V.w / 2 - 6)}; top:${px(V.y - 1.8)}; width:${px(12)}; height:${px(3.4)}; background:rgba(0,0,0,.16); transform:rotate(-4deg); z-index:2; }
#cartao::before, #cartao::after { content:""; position:absolute; top:${px(-1.7)}; width:${px(11)}; height:${px(3.2)}; background:rgba(0,0,0,.14); }
#cartao::before { left:9%; transform:rotate(-5deg); } #cartao::after { right:9%; transform:rotate(4deg); }` : ""}
${O ? `#onda { position:absolute; ${ret(O)}; display:flex; align-items:center; justify-content:center; gap:${px(0.7)}; z-index:2; }
#onda i { display:block; width:${px(0.5)}; border-radius:${px(0.3)}; }` : ""}
${cena === "claro" ? `#abre { position:absolute; left:${px(8)}; right:${px(8)}; top:${px(H * 0.09)}; z-index:3; background:${tema.claro}; color:${tema.escuro}; border-radius:${px(3)}; padding:${px(2.6)} ${px(3.2)}; text-align:center; font-weight:800; font-size:${px(A)}; line-height:1.1; letter-spacing:-0.02em; overflow-wrap:anywhere; box-shadow:0 ${px(1)} ${px(3)} rgba(0,0,0,.2); }
#abre b { color:${tema.principal}; font-weight:inherit; }` : ""}`;

  const fimDe = (k) => k < n - 1 ? dados.itens[k + 1].em : Math.min(duracao - 0.6, dados.itens[k].em + 2.4);
  const item = (it, k) => passa === "acende" ? `tl.fromTo("#it${k}", {opacity:0, x:${(-8 * u).toFixed(0)}}, {opacity:1, x:0, duration:0.35, ease:"power3.out"}, ${it.em});
tl.to("#it${k} .t", {color:"${tema.principal}", duration:0.2}, ${(it.em + 0.2).toFixed(2)});`
    : passa === "risca" ? `tl.to("#it${k} .n", {opacity:1, duration:0.15}, ${it.em});
tl.fromTo("#it${k} .t", {opacity:0}, {opacity:1, duration:0.2}, ${it.em});
tl.set("#it${k} .t", {backgroundColor:"${tema.principal}", color:"${tema.claro}"}, ${it.em});
${fimDe(k) > it.em + 0.3 ? `tl.set("#it${k} .t", {backgroundColor:"transparent", color:"${tema.cinza}", textDecoration:"line-through"}, ${fimDe(k).toFixed(2)});` : ""}`
    : `tl.to("#it${k}", {opacity:1, duration:0.2}, ${it.em});
${["caixa", "check"].includes(pele.numero) ? `tl.to("#it${k} .tq", {strokeDashoffset:0, duration:0.25}, ${(it.em + 0.08).toFixed(2)});` : ""}
${cena === "borda" && pele.numero === "caixa" ? `tl.set("#it${k} .n", {backgroundColor:"${tema.escuro}"}, ${it.em});` : ""}
${pele.realce ? `tl.set("#it${k} .t", {backgroundColor:"${tema.principal}", color:"${tema.claro}"}, ${it.em});
${k < n - 1 ? `tl.set("#it${k} .t", {backgroundColor:"transparent", color:"${tinta}"}, ${fimDe(k).toFixed(2)});` : ""}` : ""}`;
  const repete = Math.max(1, Math.floor((duracao - 0.6) / 0.28) - 1);
  const animacao = `${cena === "fatia" || cena === "papel" ? `tl.fromTo("#titulo", {opacity:0, y:${(6 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.5, ease:"power3.out"}, 0.1);`
    : cena === "claro" ? `${encolhe >= 0.45 ? `tl.to("#abre", {opacity:0, duration:0.2}, ${(encolhe - 0.2).toFixed(2)});` : ""}
tl.set("#abre", {display:"none"}, ${encolhe.toFixed(2)});
tl.to("#rosto", {left:"${px(V.x)}", top:"${px(V.y)}", width:"${px(V.w)}", height:"${px(V.h)}", borderRadius:"${px(3)}", borderWidth:"${px(0.6)}", duration:0.55, ease:"power3.inOut"}, ${encolhe.toFixed(2)});
tl.set("#palco", {display:"flex"}, ${encolhe.toFixed(2)});
tl.fromTo("#palco", {opacity:0, y:${(4 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.35, ease:"power3.out"}, ${(encolhe + 0.15).toFixed(2)});`
    : `tl.fromTo("#palco", {opacity:0, y:${(3 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.45, ease:"power3.out"}, 0.05);`}
${dados.itens.map(item).join("\n")}
${cena === "papel" ? `tl.fromTo("#prog", {scaleX:0}, {scaleX:1, duration:${duracao}, ease:"none"}, 0);` : ""}
${O ? `tl.to("#onda i", {scaleY:0.3, duration:0.28, repeat:${repete}, yoyo:true, ease:"sine.inOut", stagger:{each:0.012, from:"center"}}, 0);` : ""}
${dados.chamada ? `tl.fromTo("#chamada", {opacity:0}, {opacity:1, duration:0.3}, ${(duracao - 1.4).toFixed(2)});` : ""}`;
  const instantes = [...(cena === "claro" ? [encolhe / 2] : []), 0.25 * duracao, 0.6 * duracao, 0.95 * duracao].map((x) => +x.toFixed(2));
  return { html: moldura({ r, tema, duracao, estilo, corpo, animacao }), duracao, instantes };
}

// O exemplo que vira a demonstração: a gravação de exemplo é a silhueta feita por código em public/demo/.
export const demo = { titulo: "3 erros que travam o seu vídeo", destaque: "travam", chamada: "Comente LISTA", gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 6 },
  itens: [{ texto: "Abrir com oi", em: 1.4 }, { texto: "Texto pequeno", em: 2.4 }, { texto: "Câmera parada", em: 3.4 }] };
// O exemplo de aperto: tudo no limite que o preparo permite. Se isto cabe, o dado de verdade cabe.
export const aperto = { titulo: "Planejamento estratégico de comunicação institucional", destaque: "estratégico", chamada: "Comente PLANEJAMENTO", gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 6 },
  itens: ["Responsabilização do fornecedor", "Internacionalização da marca", "Sustentabilidade corporativa", "Desenvolvimento profissional", "Acompanhamento dos resultados", "Compartilhamento dos dados"].map((texto, k) => ({ texto, em: 0.6 + k * 0.7 })) };
