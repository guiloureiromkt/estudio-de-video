// Roteiro "fala": a gravação em tela cheia, com título, legenda em blocos no tempo da fala e o que a pele puser por cima
// (palavra ou número em destaque, imagens de apoio, enquete, tela de fecho).
// dados: { gravacao: {arquivo, duracao}, titulo, destaque, legendas: [{texto, forte, em, ate}],
//          marcos: [{texto, linha2, em, ate}], apoio: [{arquivo, em, ate}], enquete: {opcoes: [a, b], em, ate},
//          pontos: [texto], chamada }
// pele:  { titulo: "forte" | "fino" | "serifa" | "caixa" | "torto",
//          legenda: { tipo: "limpa" | "contorno" | "caixa" | "etiqueta", serifa, peso, tam, y, lado: "centro" | "esquerda", cor, forte: "cor" | "italico" | "nenhum" },
//          marco: null | { tipo: "gigante" | "cresce" | "empilhado" | "bloco" | "torto", cala },
//          apoio: null | "cheia" | "foto" | "faixas" | "mosaico" | "cartao",
//          enquete: bool, fecho: null | "pilulas", chamada: "topo" | "condensada" | "etiqueta" }
import { arquivoDeApoio, esc, gravacao, letra, linhasDe, moldura } from "../base.mjs";

// O que o Claude preenche a partir do pedido e da transcrição, antes de montar.
export const preparo = `gravacao.duracao: a duração do arquivo, em segundos (mínimo de 4).
titulo: o do pedido; "automático" vira a frase que resume a fala, em até 6 palavras; "sem título" vira null. destaque: a palavra mais forte do título.
legendas: a fala inteira, em blocos de até 3 palavras e 24 letras, na ordem; "em" e "ate" são os segundos em que o bloco começa e termina, lidos na transcrição. "forte" (opcional) é a palavra do bloco que carrega o sentido. Se o pedido disser "sem legenda", a lista vai vazia.
marcos (só nos estilos com palavra ou número em destaque): de 1 a 3 momentos da fala. "texto" é a palavra ou o número, em até 14 letras; "linha2" (opcional, até 14 letras) completa a ideia. Se o pedido trouxer o destaque escrito, ele é o primeiro marco. Quando há título, o primeiro marco começa depois de 1 segundo.
apoio: se o pedido disser para usar a pasta apoio/, uma entrada por imagem, com "arquivo" (apoio/nome.jpg), "em" e "ate" no trecho da fala que combina com ela. Imagens seguidas, sem intervalo, aparecem juntas nos estilos de faixas e de mosaico.
enquete (só no estilo de figurinhas): as duas opções do pedido, com "em" e "ate" no trecho em que a pessoa faz a pergunta.
pontos (só no estilo com tela de fecho): de 2 a 3 pontos da fala, em até 26 letras cada. chamada: a do pedido.`;

const LIMITE = { titulo: 60, bloco: 24, marco: 14, chamada: 24, opcao: 12, ponto: 26 };

export function montar({ r, tema, pele, dados }) {
  const g = dados.gravacao;
  if (!g || !g.arquivo || !(g.duracao >= 4)) throw new Error("o roteiro fala pede a gravação, com pelo menos 4 segundos");
  const { px, u, w, h, deitado } = r, W = w / u, H = h / u, dur = +g.duracao;
  const n2 = (x) => (+x).toFixed(2), U = (n) => (n * u).toFixed(0);
  const curto = (txt, lim, nome) => { const s = String(txt ?? "").trim(); if (!s) throw new Error(`${nome} veio em branco`); if (s.length > lim) throw new Error(`${nome} passa de ${lim} letras: "${s}"`); return s; };
  const trecho = (x, nome) => { if (!(x.em >= 0 && x.ate > x.em && x.ate <= dur + 0.05)) throw new Error(`${nome}: o trecho de ${x.em} a ${x.ate} segundos não cabe na gravação de ${dur} segundos`); return x; };
  const cruza = (a, b) => a.em < b.ate - 0.01 && a.ate > b.em + 0.01;
  const L = pele.legenda, lado = 8, comMarco = pele.marco && (dados.marcos || []).length > 0;

  // O tempo de cada coisa. O fecho e a chamada ficam no fim; o título sai antes do primeiro destaque.
  const marcos = comMarco ? dados.marcos.map((m, k) => trecho({ ...m, texto: curto(m.texto, LIMITE.marco, `destaque ${k + 1}`), linha2: m.linha2 ? curto(m.linha2, LIMITE.marco, `segunda linha do destaque ${k + 1}`) : "" }, `destaque ${k + 1}`)) : [];
  if (marcos.length > 3) throw new Error("o roteiro fala aceita até 3 destaques");
  const apoio = pele.apoio ? (dados.apoio || []).map((a, k) => ({ ...trecho(a, `imagem de apoio ${k + 1}`), src: arquivoDeApoio(a, k) })) : [];
  const pontos = pele.fecho && dados.pontos ? dados.pontos.map((p, k) => curto(p, LIMITE.ponto, `ponto ${k + 1}`)) : [];
  if (pontos.length === 1 || pontos.length > 3) throw new Error("a tela de fecho pede 2 ou 3 pontos");
  const fecho = pontos.length ? { em: dur - 2.4, ate: dur } : null;
  const chamada = dados.chamada ? { texto: curto(dados.chamada, LIMITE.chamada, "a chamada final"), em: dur - 1.5, ate: dur } : null;
  // Imagens seguidas viram um grupo só (as faixas e o mosaico mostram o grupo inteiro de uma vez).
  const grupos = apoio.reduce((gs, a) => { const u2 = gs[gs.length - 1]; if (u2 && a.em - u2.ate < 0.15) { u2.ate = a.ate; u2.itens.push(a); } else gs.push({ em: a.em, ate: a.ate, itens: [a] }); return gs; }, []);
  const emGrupo = pele.apoio === "faixas" || pele.apoio === "mosaico";
  const primeiro = Math.min(...marcos.map((m) => m.em), ...(pele.apoio === "faixas" || pele.apoio === "foto" ? grupos.map((x) => x.em) : []), Infinity);
  const titulo = dados.titulo ? { texto: curto(dados.titulo, LIMITE.titulo, "o título"), em: 0.1, ate: Math.min(2.4, primeiro - 0.05) } : null;
  if (titulo && titulo.ate < 0.8) throw new Error("com título, o primeiro destaque (e a primeira imagem, nos estilos de faixas e de foto) começa depois de 1 segundo");
  const visiveis = marcos.filter((m) => !(fecho && cruza(m, fecho)));

  // A legenda: cada bloco é um elemento que só existe no seu trecho. Um bloco se cala quando a tela é de outra coisa.
  const noTopo = (b) => pele.apoio === "faixas" && grupos.some((x) => cruza(b, x));
  const calam = [...(fecho ? [fecho] : []), ...(pele.marco?.cala ? visiveis : [])];
  const blocos = (dados.legendas || []).map((b, k) => trecho({ ...b, texto: curto(b.texto, LIMITE.bloco, `o bloco ${k + 1} da legenda`), k }, `bloco ${k + 1} da legenda`))
    .filter((b) => !calam.some((c) => cruza(b, c)))
    .filter((b) => !(noTopo(b) && [titulo, chamada].some((c) => c && cruza(b, c))));
  const comForte = (txt, forte) => { const t = esc(txt), f = forte ? esc(forte) : ""; return f && t.includes(f) ? t.replace(f, `<b>${f}</b>`) : t; };
  const sombra = `text-shadow:0 0 ${px(1.4)} rgba(0,0,0,.75), 0 ${px(0.3)} ${px(0.6)} rgba(0,0,0,.6), 0 0 ${px(3.5)} rgba(0,0,0,.35)`;
  // Legenda inteira na cor da marca: o contorno é claro e a sombra escura, para ler sobre vídeo claro e sobre vídeo escuro.
  const oc = 0.2, contornoClaro = `text-shadow:${[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y]) => `${px(x * oc)} ${px(y * oc)} 0 ${tema.claro}`).join(", ")}, 0 ${px(0.3)} ${px(1.2)} rgba(0,0,0,.7), 0 0 ${px(2.4)} rgba(0,0,0,.45)`;
  const o = 0.24, contorno = `text-shadow:${[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y]) => `${px(x * o)} ${px(y * o)} 0 ${tema.escuro}`).join(", ")}, 0 0 ${px(1.2)} rgba(0,0,0,.5)`;
  const corDe = (nome) => (nome === "principal" ? tema.principal : nome === "escuro" ? tema.escuro : tema.claro);
  const direita = L.lado === "esquerda" ? W * (L.tipo === "etiqueta" ? 0.12 : 0.22) : lado;

  // O título e a chamada ocupam o topo; o tamanho encolhe até caber em um quarto da altura.
  const larguraTopo = Math.min(W - 2 * lado, 112);
  const cabe = (txt, T, max) => { let t = T; while (t > T * 0.55 && linhasDe(txt, t, larguraTopo) * t * 1.08 > max) t -= 0.2; return t; };
  const tt = titulo ? cabe(titulo.texto, { forte: 6.6, fino: 7, serifa: 8.2, caixa: 5.4, torto: 6 }[pele.titulo] || 6.6, H * 0.22) : 0;

  // Os destaques. Cada tipo calcula o tamanho da letra pela largura do quadro e pelo número de letras.
  // A largura de uma palavra em caixa alta, em "letras médias": letra estreita, larga, número e sinal pesam diferente.
  const largura = (s) => [...s.toUpperCase()].reduce((t, c) => t + (c === " " ? 0.3 : /[I1.,:;!'|]/.test(c) ? 0.34 : /[MW%@]/.test(c) ? 0.9 : /[0-9]/.test(c) ? 0.56 : 0.66), 0);
  const tamanho = { gigante: (s) => Math.min(H * 0.3, 34, (0.88 * W) / largura(s)), bloco: (s) => Math.min(H * 0.24, 24, (0.86 * W) / (largura(s) * 1.06)),
    cresce: (s, s2) => Math.min(12, (W - 2 * lado) / (Math.max(s.length, s2.length) * 0.62)), empilhado: (s, s2) => Math.min(9, (0.84 * W) / (Math.max(s.length, s2.length) * 0.7)),
    torto: (s) => Math.min(8, (0.7 * W) / (s.length * 0.72)) };
  const htmlMarco = (m, k) => {
    const T = pele.marco.tipo, tam = tamanho[T](m.texto, m.linha2), id = `mc${k}`;
    if (T === "gigante") return `<div class="mc gigante" id="${id}"><span class="in"><span class="cx" data-conferir="destaque${k + 1}" style="font-size:${px(tam)}">${esc(m.texto)}</span></span></div>`;
    if (T === "bloco") return `<div class="mc bloco" id="${id}"><span class="in"><span class="cx" data-conferir="destaque${k + 1}" style="font-size:${px(tam)}">${esc(m.texto)}</span></span></div>`;
    if (T === "torto") return `<div class="mc torto" id="${id}"><span class="in"><span class="cx" data-conferir="destaque${k + 1}" style="font-size:${px(tam)}">${esc(m.texto)}</span></span></div>`;
    if (T === "empilhado") return `<div class="mc empilhado" id="${id}" style="font-size:${px(tam)}"><span class="in" data-conferir="destaque${k + 1}"><span class="l1">${esc(m.texto)}</span>${m.linha2 ? `<span class="l2">${esc(m.linha2)}</span>` : ""}</span></div>`;
    return `<div class="mc cresce" id="${id}" style="font-size:${px(tam)}"><span class="in" data-conferir="destaque${k + 1}">${m.texto.split(/\s+/).map((p) => `<span class="pl">${esc(p)}</span>`).join(" ")}${m.linha2 ? `<span class="l2 pl">${esc(m.linha2)}</span>` : ""}</span></div>`;
  };

  // As imagens de apoio, do jeito da pele.
  const fotoH = H * 0.5, fotoW = fotoH * 0.8, cartao = Math.min(40, H * 0.36);
  const colunas = deitado ? 5 : 3, fileiras = deitado ? 3 : 4;
  const htmlApoio = emGrupo ? grupos.map((x, k) => {
    const de = (i) => x.itens[i % x.itens.length].src;
    if (pele.apoio === "faixas") return `<div class="ap faixas" id="ap${k}">${[0, 1, 2].map((i) => `<div class="fx"><img src="${de(i)}" style="object-position:${[22, 50, 78][i]}% 50%" alt="" /></div>`).join("")}</div>`;
    return `<div class="ap mosaico" id="ap${k}">${Array.from({ length: colunas * fileiras }, (_, i) => `<div class="tl"><img src="${de(i + Math.floor(i / colunas))}" alt="" /></div>`).join("")}<i class="veu"></i></div>`;
  }).join("") : apoio.map((a, k) => pele.apoio === "cheia" ? `<img class="ap cheia" id="ap${k}" src="${a.src}" alt="" />`
    : `<div class="ap ${pele.apoio}" id="ap${k}"><img src="${a.src}" alt="" /></div>`).join("");
  const trechosDeApoio = emGrupo ? grupos : apoio;

  const enquete = pele.enquete && dados.enquete ? trecho({ ...dados.enquete, opcoes: (dados.enquete.opcoes || []).map((x, k) => curto(x, LIMITE.opcao, `a opção ${k + 1} da enquete`)) }, "enquete") : null;
  if (enquete && enquete.opcoes.length !== 2) throw new Error("a enquete pede 2 opções");
  const chamadaNoFecho = chamada && fecho;
  const tc = chamada ? Math.min(pele.chamada === "condensada" ? 7 : 4.8, (larguraTopo) / (chamada.texto.length * (pele.chamada === "condensada" ? 0.7 : 0.66))) : 0;

  const corpo = `${gravacao(g, "position:absolute;inset:0;width:100%;height:100%;object-fit:cover")}
${htmlApoio}
${fecho ? `<div id="fecho"><i class="grade"></i>${["se", "sd", "ie", "id"].map((c) => `<i class="canto ${c}"></i>`).join("")}<div id="pilulas">${pontos.map((p, k) => `<span class="pi" id="pi${k}" data-conferir="ponto${k + 1}">${esc(p)}</span>`).join("")}</div></div>` : ""}
${titulo ? `<div id="titulo" class="${pele.titulo}"><span class="in"><span class="cx" data-conferir="titulo">${comForte(titulo.texto, dados.destaque)}</span></span></div>` : ""}
${blocos.map((b) => `<div class="lg${noTopo(b) ? " topo" : ""}" id="lg${b.k}"><span class="in" data-conferir="legenda${b.k + 1}"><span class="tx">${comForte(b.texto, b.forte)}</span></span></div>`).join("\n")}
${visiveis.map(htmlMarco).join("\n")}
${enquete ? `<div id="enquete">${enquete.opcoes.map((x, k) => `<span class="op" data-conferir="opcao${k + 1}"><i class="cb"></i>${esc(x)}</span>`).join("")}</div>` : ""}
${chamada ? `<div id="chamada" class="${chamadaNoFecho ? "nofecho" : pele.chamada || "topo"}"><span class="in"><span class="cx" data-conferir="chamada" style="font-size:${px(tc)}">${esc(chamada.texto)}</span></span></div>` : ""}`;

  const caixa = (fundo, cor) => `background:${fundo}; color:${cor}; padding:.16em .42em; -webkit-box-decoration-break:clone; box-decoration-break:clone;`;
  const estilo = `
.ap, .lg, .mc, #titulo, #chamada, #enquete, #fecho { display:none; }
img { display:block; }
.ap.cheia { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.ap.foto { position:absolute; left:${px((W - fotoW) / 2)}; top:${px(H * 0.11)}; width:${px(fotoW)}; height:${px(fotoH)}; border:${px(1.3)} solid ${tema.claro}; box-shadow:0 ${px(1.2)} ${px(4)} rgba(0,0,0,.45); }
.ap.cartao { position:absolute; left:${px((W - cartao) / 2)}; top:${px(H * 0.5)}; width:${px(cartao)}; height:${px(cartao)}; border-radius:${px(2.6)}; overflow:hidden; border:${px(0.5)} solid ${tema.claro}; box-shadow:0 ${px(1)} ${px(3.5)} rgba(0,0,0,.45); }
.ap.foto img, .ap.cartao img, .fx img, .tl img { width:100%; height:100%; object-fit:cover; }
.ap.faixas { position:absolute; inset:0; background:${tema.escuro}; padding:${px(H * 0.2)} 0 0; gap:${px(1.1)}; }
.fx { flex:1; height:100%; overflow:hidden; }
.ap.mosaico { position:absolute; inset:0; background:${tema.escuro}; grid-template-columns:repeat(${colunas}, 1fr); grid-template-rows:repeat(${fileiras}, 1fr); gap:${px(1.4)}; padding:${px(1.4)}; }
.tl { overflow:hidden; border-radius:${px(1.2)}; min-height:0; }
.veu { position:absolute; inset:0; background:rgba(0,0,0,.42); }
.in, .cx { display:inline-block; max-width:100%; }
#titulo { position:absolute; left:${px((W - larguraTopo) / 2)}; width:${px(larguraTopo)}; top:${px(7)}; text-align:center; color:${tema.claro}; font-size:${px(tt)}; line-height:1.08; letter-spacing:-0.02em; overflow-wrap:anywhere; ${sombra}; }
#titulo b { color:${tema.principal}; font-weight:inherit; }
#titulo.forte { font-weight:800; }
#titulo.fino { font-weight:300; }
#titulo.serifa { font-family:${letra(tema, true)}; font-weight:300; }
#titulo.serifa b { color:inherit; font-style:italic; }
#titulo.caixa { font-weight:700; text-shadow:none; line-height:1.5; }
#titulo.caixa .cx { display:inline; ${caixa(tema.principal, tema.claro)} }
#titulo.caixa b { color:inherit; font-family:${letra(tema, true)}; font-style:italic; font-weight:300; }
#titulo.torto { left:${px(lado)}; width:${px(W * 0.72)}; top:${px(H * 0.115 + 10)}; text-align:left; font-weight:900; text-transform:uppercase; text-shadow:none; line-height:1.2; }
#titulo.torto .cx { background:${tema.principal}; color:${tema.claro}; padding:.14em .4em; transform:rotate(-3deg); transform-origin:left center; }
#titulo.torto b { color:inherit; }
.lg { position:absolute; left:${px(lado)}; right:${px(direita)}; top:${px(H * L.y)}; transform:translateY(-50%); text-align:${L.lado === "esquerda" ? "left" : "center"}; font-family:${letra(tema, L.serifa)}; font-weight:${L.peso}; font-size:${px(L.tam)}; line-height:${L.tipo === "caixa" || L.tipo === "etiqueta" ? 1.5 : 1.14}; letter-spacing:${L.serifa ? "-0.015em" : "-0.005em"}; color:${corDe(L.cor)}; }
.lg.topo { top:${px(H * 0.105)}; font-size:${px(Math.min(L.tam, 6.4))}; }
.lg .in { overflow-wrap:anywhere; ${L.tipo === "caixa" || L.tipo === "etiqueta" ? "padding:0 .45em;" : ""} ${L.tipo === "contorno" ? (L.cor === "principal" ? contornoClaro : contorno) : L.tipo === "limpa" ? sombra : ""}; }
${L.tipo === "caixa" ? `.lg .tx { ${caixa(tema.principal, tema.claro)} }` : ""}
${L.tipo === "etiqueta" ? `.lg .tx { ${caixa(tema.claro, tema.escuro)} border-radius:${px(0.5)}; }` : ""}
.lg b { font-weight:inherit; ${L.forte === "cor" ? `color:${tema.principal}; ${contorno};` : L.forte === "italico" ? `font-family:${letra(tema, true)}; font-style:italic; font-weight:300; font-size:1.08em;` : ""} }
.mc { position:absolute; left:0; right:0; text-align:center; color:${tema.claro}; line-height:1; white-space:nowrap; }
.mc.gigante { top:${px(H * 0.34)}; transform:translateY(-50%); font-family:${letra(tema, true)}; font-weight:300; text-transform:uppercase; letter-spacing:-0.03em; text-shadow:0 0 ${px(3)} rgba(0,0,0,.6), 0 ${px(0.4)} ${px(1)} rgba(0,0,0,.65), 0 0 ${px(0.8)} rgba(0,0,0,.55); }
.mc.gigante .cx { transform:scaleX(.8); }
.mc.bloco { top:${px(H * 0.5)}; transform:translateY(-50%); font-weight:900; text-transform:uppercase; letter-spacing:-0.02em; ${sombra}; }
.mc.bloco .cx { transform:scaleX(.82); }
.mc.torto { left:${px(lado)}; right:auto; top:${px(H * 0.115 + 10)}; text-align:left; font-weight:900; text-transform:uppercase; }
.mc.torto .cx { background:${tema.principal}; color:${tema.claro}; padding:.14em .4em; transform:rotate(-3deg); transform-origin:left center; }
.mc.empilhado { top:${px(H * L.y)}; transform:translateY(-50%); font-weight:900; text-transform:uppercase; line-height:1.02; ${contorno}; }
.mc.empilhado .l1, .mc.empilhado .l2 { display:block; }
.mc.empilhado .l2 { color:${tema.principal}; }
.mc.cresce { left:${px(lado)}; right:${px(lado)}; top:${px(H * 0.64)}; transform:translateY(-50%); text-align:left; font-weight:600; letter-spacing:-0.03em; line-height:1.06; ${sombra}; }
.mc.cresce .pl { display:inline-block; opacity:0; }
.mc.cresce .l2 { display:block; color:${tema.principal}; font-family:${letra(tema, true)}; font-style:italic; font-weight:300; letter-spacing:-0.01em; }
#enquete { position:absolute; left:${px(lado)}; top:${px(H * 0.58)}; flex-direction:column; align-items:flex-start; gap:${px(1.1)}; }
.op { display:inline-flex; align-items:center; gap:${px(1)}; background:${tema.claro}; color:${tema.escuro}; font-weight:700; font-size:${px(4)}; line-height:1; padding:${px(1.1)} ${px(1.5)}; border-radius:${px(0.5)}; opacity:0; }
.cb { display:block; width:${px(2.8)}; height:${px(2.8)}; border:${px(0.35)} solid ${tema.principal}; border-radius:${px(0.4)}; }
#chamada { position:absolute; left:${px((W - larguraTopo) / 2)}; width:${px(larguraTopo)}; top:${px(7)}; text-align:center; color:${tema.claro}; font-weight:800; line-height:1.1; white-space:nowrap; ${sombra}; }
#chamada.condensada { color:${tema.principal}; font-weight:900; text-transform:uppercase; }
#chamada.condensada .cx { transform:scaleX(.84); }
#chamada.etiqueta { left:${px(lado)}; width:auto; top:${px(H * 0.74)}; text-align:left; text-shadow:none; text-transform:uppercase; font-weight:900; }
#chamada.etiqueta .cx { background:${tema.principal}; color:${tema.claro}; padding:.2em .45em; }
#chamada.nofecho { top:auto; bottom:${px(H * 0.1)}; text-shadow:none; font-weight:600; }
#fecho { position:absolute; inset:0; background:${tema.escuro}; }
.grade { position:absolute; inset:0; background-image:linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px); background-size:${px(6)} ${px(6)}; }
.canto { position:absolute; width:${px(3)}; height:${px(3)}; border:0 solid ${tema.cinza}; }
.canto.se { left:${px(5)}; top:${px(5)}; border-width:${px(0.3)} 0 0 ${px(0.3)}; } .canto.sd { right:${px(5)}; top:${px(5)}; border-width:${px(0.3)} ${px(0.3)} 0 0; }
.canto.ie { left:${px(5)}; bottom:${px(5)}; border-width:0 0 ${px(0.3)} ${px(0.3)}; } .canto.id { right:${px(5)}; bottom:${px(5)}; border-width:0 ${px(0.3)} ${px(0.3)} 0; }
#pilulas { position:absolute; left:0; right:0; top:${px(H * 0.26)}; bottom:${px(H * 0.26)}; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:${px(2.4)}; }
.pi { background:rgba(255,255,255,.09); color:${tema.claro}; font-weight:600; font-size:${px(3)}; letter-spacing:.07em; text-transform:uppercase; line-height:1; padding:${px(2.2)} ${px(3.6)}; border-radius:${px(9)}; white-space:nowrap; opacity:0; }`;

  // A animação. Cada coisa aparece (display) no começo do seu trecho e some no fim; o que entra, entra curto.
  const mostra = (sel, x, como = "block") => `tl.set("${sel}", {display:"${como}"}, ${n2(x.em)});${x.ate < dur - 0.02 ? ` tl.set("${sel}", {display:"none"}, ${n2(x.ate)});` : ""}`;
  const entra = (sel, em, de = `opacity:0, y:${U(1.2)}`, d = 0.16) => `tl.fromTo("${sel}", {${de}}, {opacity:1, x:0, y:0, scale:1, duration:${d}, ease:"power3.out"}, ${n2(em)});`;
  const linhas = [];
  if (titulo) linhas.push(mostra("#titulo", titulo), entra("#titulo .in", titulo.em, `opacity:0, y:${U(3)}`, 0.4));
  blocos.forEach((b) => linhas.push(mostra(`#lg${b.k}`, b), entra(`#lg${b.k} .in`, b.em)));
  visiveis.forEach((m, k) => {
    linhas.push(mostra(`#mc${k}`, m));
    if (pele.marco.tipo === "cresce") { const n = m.texto.split(/\s+/).length + (m.linha2 ? 1 : 0), passo = Math.min(0.32, (m.ate - m.em) * 0.6 / n);
      linhas.push(`tl.to("#mc${k} .pl", {opacity:1, duration:0.12, stagger:${n2(passo)}}, ${n2(m.em)});`); }
    else linhas.push(entra(`#mc${k} .in`, m.em, pele.marco.tipo === "torto" ? `opacity:0, x:${U(-4)}` : "opacity:0, scale:1.12", 0.22));
  });
  trechosDeApoio.forEach((a, k) => {
    if (pele.apoio === "cheia") linhas.push(mostra(`#ap${k}`, a), `tl.fromTo("#ap${k}", {scale:1.1}, {scale:1, duration:${n2(a.ate - a.em)}, ease:"none"}, ${n2(a.em)});`);
    else if (pele.apoio === "foto") linhas.push(mostra(`#ap${k}`, a), `tl.fromTo("#ap${k}", {opacity:0, y:${U(-5)}, rotation:${k % 2 ? 9 : -10}}, {opacity:1, y:0, rotation:${k % 2 ? 4 : -5}, duration:0.3, ease:"back.out(1.4)"}, ${n2(a.em)});`);
    else if (pele.apoio === "cartao") linhas.push(mostra(`#ap${k}`, a), `tl.fromTo("#ap${k}", {opacity:0, scale:0.86}, {opacity:1, scale:1, duration:0.25, ease:"back.out(1.6)"}, ${n2(a.em)});`);
    else if (pele.apoio === "faixas") linhas.push(mostra(`#ap${k}`, a, "flex"), `tl.fromTo("#ap${k} .fx", {opacity:0, y:${U(8)}}, {opacity:1, y:0, duration:0.3, stagger:0.08, ease:"power3.out"}, ${n2(a.em)});`);
    else linhas.push(mostra(`#ap${k}`, a, "grid"), `tl.fromTo("#ap${k} .tl", {opacity:0, scale:0.9}, {opacity:1, scale:1, duration:0.2, stagger:0.02, ease:"power2.out"}, ${n2(a.em)});`);
  });
  if (enquete) linhas.push(mostra("#enquete", enquete, "flex"), `tl.to("#enquete .op", {opacity:1, duration:0.14, stagger:0.25}, ${n2(enquete.em)});`);
  if (fecho) { const passo = 1.5 / pontos.length;
    linhas.push(mostra("#fecho", fecho), `tl.fromTo("#fecho", {opacity:0}, {opacity:1, duration:0.2}, ${n2(fecho.em)});`);
    pontos.forEach((_, k) => { const t = fecho.em + 0.25 + k * passo;
      linhas.push(`tl.fromTo("#pi${k}", {opacity:0, y:${U(1.5)}}, {opacity:1, y:0, backgroundColor:"${tema.principal}", duration:0.2, ease:"power3.out"}, ${n2(t)});`);
      if (k < pontos.length - 1) linhas.push(`tl.to("#pi${k}", {backgroundColor:"rgba(255,255,255,.09)", duration:0.2}, ${n2(t + passo)});`); }); }
  if (chamada) linhas.push(mostra("#chamada", chamada), entra("#chamada .in", chamada.em, `opacity:0, y:${U(2)}`, 0.3));

  // Os instantes em que a conferência de borda olha: o meio de cada texto que aparece.
  const meio = (x) => +((x.em + Math.min(x.ate, dur)) / 2).toFixed(2);
  const instantes = [...new Set([titulo && meio(titulo), ...blocos.map(meio), ...visiveis.map((m) => +(m.ate - 0.05).toFixed(2)), ...trechosDeApoio.map(meio), enquete && +(enquete.ate - 0.05).toFixed(2), +(dur - 0.1).toFixed(2)].filter((t) => t || t === 0))];
  return { html: moldura({ r, tema, duracao: dur, estilo, corpo, animacao: linhas.join("\n") }), duracao: dur, instantes };
}

// O exemplo que vira a demonstração. A gravação e as imagens são as de exemplo, feitas por código em public/demo/.
export const demo = { gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7 }, titulo: "O que mudou o meu vídeo", destaque: "mudou", chamada: "Comente FRASE",
  legendas: [{ texto: "Eu postava todo dia", em: 0.2, ate: 1.1 }, { texto: "e ninguém via.", forte: "ninguém", em: 1.1, ate: 2.0 }, { texto: "Mudei uma coisa:", em: 2.0, ate: 2.8 },
    { texto: "a primeira frase.", forte: "primeira", em: 2.8, ate: 3.8 }, { texto: "Em trinta dias,", em: 3.8, ate: 4.5 }, { texto: "doze mil pessoas", forte: "doze mil", em: 4.5, ate: 5.4 }, { texto: "chegaram.", em: 5.4, ate: 6.2 }],
  marcos: [{ texto: "12 mil", linha2: "pessoas novas.", em: 4.4, ate: 5.5 }],
  apoio: [{ arquivo: "public/demo/apoio-1.jpg", em: 2.0, ate: 2.6 }, { arquivo: "public/demo/apoio-2.jpg", em: 2.6, ate: 3.2 }, { arquivo: "public/demo/apoio-3.jpg", em: 3.2, ate: 3.8 }],
  enquete: { opcoes: ["postar mais", "abrir melhor"], em: 3.8, ate: 5.4 }, pontos: ["Abra pela dor", "Uma ideia só", "Peça uma ação"] };
// O exemplo de aperto: tudo no limite que o preparo permite. Se isto cabe, o dado de verdade cabe.
export const aperto = { gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7 }, titulo: "Planejamento estratégico de comunicação institucional hoje", destaque: "estratégico", chamada: "Comente RESPONSABILIDADE",
  legendas: ["Responsabilização mútua", "internacionalização já", "desenvolvimento pessoal", "sustentabilidade real", "acompanhamento diário", "compartilhamento livre", "Extraordinariamente bom"].map((texto, k) => ({ texto, forte: texto.split(" ")[0], em: 0.2 + k * 0.9, ate: 1.1 + k * 0.9 })),
  marcos: [{ texto: "Extraordinária", linha2: "acompanhamento", em: 1.2, ate: 2.0 }, { texto: "1.234.567,89 %", linha2: "desenvolvendo.", em: 4.4, ate: 5.4 }],
  apoio: [{ arquivo: "public/demo/apoio-1.jpg", em: 2.0, ate: 2.6 }, { arquivo: "public/demo/apoio-2.jpg", em: 2.6, ate: 3.2 }, { arquivo: "public/demo/apoio-3.jpg", em: 3.2, ate: 3.8 }],
  enquete: { opcoes: ["planejamento", "investimento"], em: 3.8, ate: 5.4 }, pontos: ["Responsabilização do sócio", "Internacionalização hoje!!", "Sustentabilidade da marca."] };
