// Roteiro "moldura": a gravação dividida ou enquadrada com outra coisa (um painel de prova, uma faixa de legenda,
// uma janela de conversa, um mural de fotos, um fundo claro, uma imagem de fundo, um quadro no escuro).
// dados: { gravacao: {arquivo, duracao, recortada}, titulo, destaque, legendas: [{texto, forte, em, ate}],
//          marcos: [{texto, linha2, em, ate}], apoio: [{arquivo, em, ate}], itens: [{texto, em}], chamada }
// pele:  { cena: "prova" | "faixa" | "janela" | "mural" | "recorte" | "fundo" | "quadro" }
import { ajustar, arquivoDeApoio, esc, gravacao, letra, linhasDe, moldura } from "../base.mjs";

// O que o Claude preenche a partir do pedido e da transcrição, antes de montar.
export const preparo = `gravacao.duracao: a duração do arquivo, em segundos (mínimo de 4).
titulo: o do pedido; "automático" vira a frase que resume a fala, em até 6 palavras; "sem título" vira null. destaque: a palavra mais forte do título.
legendas: a fala inteira, em blocos de até 3 palavras e 24 letras, na ordem; "em" e "ate" são os segundos em que o bloco começa e termina, lidos na transcrição. "forte" (opcional) é a palavra do bloco que carrega o sentido; no estilo de fundo claro ela é a palavra que fica enorme. Se o pedido disser "sem legenda", a lista vai vazia.
marcos (só nos estilos de prova em cima, mural e quadro no escuro): de 1 a 3 momentos da fala. "texto" é a palavra ou o número, em até 14 letras; "linha2" (opcional, até 14 letras) completa a ideia. No mural com título, o primeiro marco começa depois de 1 segundo.
apoio (prova em cima, faixa no meio, mural e quadro no escuro): se o pedido disser para usar a pasta apoio/, uma entrada por imagem, com "arquivo" (apoio/nome.jpg), "em" e "ate" no trecho da fala que combina com ela. No mural, de 2 a 4 imagens viram as fotos presas no fim; sem imagens, as palavras dos marcos viram os bilhetes do mural. No estilo de fundo trocado, a única entrada é a imagem de fundo do pedido (com "em" 0 e "ate" igual à duração).
itens (só na janela de conversa): de 2 a 5 pontos da fala, em até 40 letras cada; "em" é o segundo em que a pessoa começa a falar de cada um. Se o pedido trouxer os itens escritos, são eles, na ordem.
recorte (só nos estilos de fundo claro e de fundo trocado): antes de montar, rode "node cenas/recortar.mjs gravacoes/arquivo.mp4 --sobre claro" (fundo claro) ou "--sobre apoio/imagem.jpg" (fundo trocado, com a imagem de fundo do pedido). Se sair "Pronto", gravacao.arquivo passa a ser o arquivo novo que ele escreveu em gravacoes/, gravacao.recortada vai true e, no fundo trocado, apoio vai vazio. Se sair o código 4, o recorte não está instalado: siga com a gravação original e gravacao.recortada false, e diga à pessoa que o vídeo sai com ela numa moldura e que "pip install backgroundremover" solta ela do fundo na próxima vez. O recorte demora uns doze minutos por minuto de fala em máquina sem placa de vídeo: avise antes de começar. No fundo trocado, a gravação deve estar no mesmo formato do vídeo (em pé para vídeo em pé, deitada para deitado).
chamada: a do pedido.`;

const LIMITE = { titulo: 60, bloco: 24, marco: 14, chamada: 24, item: 40 };
const DIVIDIDO = ["prova", "faixa", "janela"];

export function montar({ r, tema, pele, dados }) {
  const C = pele.cena, g = dados.gravacao;
  if (!g || !g.arquivo || !(g.duracao >= 4)) throw new Error("o roteiro moldura pede a gravação, com pelo menos 4 segundos");
  const { px, u, w, h, deitado } = r, W = w / u, H = h / u, dur = +g.duracao, lado = deitado || w === h, dividido = DIVIDIDO.includes(C);
  const n2 = (x) => (+x).toFixed(2), U = (n) => (n * u).toFixed(0);
  const curto = (txt, lim, nome) => { const s = String(txt ?? "").trim(); if (!s) throw new Error(`${nome} veio em branco`); if (s.length > lim) throw new Error(`${nome} passa de ${lim} letras: "${s}"`); return s; };
  const trecho = (x, nome) => { if (!(x.em >= 0 && x.ate > x.em && x.ate <= dur + 0.05)) throw new Error(`${nome}: o trecho de ${x.em} a ${x.ate} segundos não cabe na gravação de ${dur} segundos`); return x; };
  const cruza = (a, b) => a.em < b.ate - 0.01 && a.ate > b.em + 0.01;
  // A largura de uma palavra em "letras médias": letra estreita, larga, número e sinal pesam diferente.
  const largura = (s) => [...String(s).toUpperCase()].reduce((t, c) => t + (c === " " ? 0.3 : /[I1.,:;!'|]/.test(c) ? 0.34 : /[MW%@]/.test(c) ? 0.9 : /[0-9]/.test(c) ? 0.56 : 0.66), 0);
  const cabe = (txt, T, larg, max) => { let t = T; while (t > T * 0.55 && linhasDe(txt, t, larg) * t * 1.1 > max) t -= 0.2; return t; };
  const caixa = (z) => `left:${px(z.x)}; top:${px(z.y)}; width:${px(z.w)}; height:${px(z.h)}`;
  const comForte = (txt, forte) => { const t = esc(txt), f = forte ? esc(forte) : ""; return f && t.includes(f) ? t.replace(f, `<b>${f}</b>`) : t; };
  const sombra = `text-shadow:0 0 ${px(1.4)} rgba(0,0,0,.6), 0 ${px(0.3)} ${px(0.6)} rgba(0,0,0,.5)`;
  const o = 0.17, contorno = `text-shadow:${[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y]) => `${px(x * o)} ${px(y * o)} 0 ${tema.escuro}`).join(", ")}, 0 0 ${px(1.2)} rgba(0,0,0,.5)`;

  // As zonas: P é o painel (só nos estilos divididos) e V é onde a gravação aparece.
  const recortada = !!g.recortada && (C === "recorte" || C === "fundo");
  let P = null, V = { x: 0, y: 0, w: W, h: H };
  if (dividido && lado) { const pw = W * (deitado ? 0.54 : 0.5); P = { x: 0, y: 0, w: pw, h: H }; V = { x: pw, y: 0, w: W - pw, h: H }; }
  else if (dividido) { const ph = H * (C === "janela" ? 0.54 : 0.46); P = { x: 0, y: 0, w: W, h: ph }; V = { x: 0, y: ph, w: W, h: H - ph }; }
  else if (C === "quadro" && deitado) V = { x: 5, y: 6, w: W * 0.6, h: H - 12 };
  else if (C === "quadro") { const topo = Math.max(18, H * 0.17), pe = Math.max(11, H * 0.13); V = { x: 3, y: topo, w: W - 6, h: H - topo - pe }; }
  else if (C === "recorte" && deitado) V = recortada ? { x: W * 0.5, y: H * 0.08, w: W * 0.46, h: H * 0.92 } : { x: W * 0.54, y: H * 0.1, w: W * 0.4, h: H * 0.8 };
  else if (C === "recorte") V = recortada ? { x: W * 0.06, y: H * 0.4, w: W * 0.88, h: H * 0.6 } : { x: W * 0.1, y: H * 0.4, w: W * 0.8, h: Math.min(H * 0.56, W * 0.92) };
  else if (C === "fundo" && !recortada) V = deitado ? { x: W * 0.56, y: H * 0.3, w: W * 0.4, h: H * 0.7 } : { x: W * 0.07, y: H * 0.44, w: W * 0.86, h: H * 0.56 };

  // O tempo de cada coisa. A chamada fica no fim; no mural, as fotos são presas nos últimos segundos.
  const usaMarco = ["prova", "mural", "quadro"].includes(C), usaApoio = ["prova", "faixa", "mural", "quadro"].includes(C);
  const marcos = usaMarco ? (dados.marcos || []).map((m, k) => trecho({ ...m, texto: curto(m.texto, LIMITE.marco, `destaque ${k + 1}`), linha2: m.linha2 ? curto(m.linha2, LIMITE.marco, `segunda linha do destaque ${k + 1}`) : "" }, `destaque ${k + 1}`)) : [];
  if (marcos.length > 3) throw new Error("o roteiro moldura aceita até 3 destaques");
  const apoio = usaApoio ? (dados.apoio || []).map((a, k) => ({ ...trecho(a, `imagem de apoio ${k + 1}`), src: arquivoDeApoio(a, k) })) : [];
  let fundo = null;
  if (C === "fundo" && !recortada) { const a = (dados.apoio || [])[0]; if (!a) throw new Error("o estilo de fundo trocado pede a imagem de fundo, na pasta apoio/"); fundo = arquivoDeApoio(a, 0); }
  const itens = C === "janela" ? (dados.itens || []).map((it, k) => ({ texto: curto(it && it.texto, LIMITE.item, `o item ${k + 1}`), em: +it.em })) : [];
  if (C === "janela" && (itens.length < 2 || itens.length > 5)) throw new Error("a janela de conversa pede de 2 a 5 itens");
  itens.forEach((it, k) => { if (!(it.em >= 0 && it.em < dur - 0.3) || (k && it.em <= itens[k - 1].em)) throw new Error(`o item ${k + 1} está fora de hora: cada item entra depois do anterior e antes do fim da gravação`); });
  const fotos = C !== "mural" ? [] : apoio.length ? apoio.slice(0, 4).map((a) => ({ src: a.src })) : marcos.map((m) => ({ texto: m.texto }));
  if (C === "mural" && apoio.length === 1) throw new Error("o mural pede de 2 a 4 imagens na pasta apoio/ (ou nenhuma: aí as palavras em destaque viram os bilhetes)");
  const fecho = fotos.length ? { em: dur - 2.8, ate: dur } : null;
  const chamada = dados.chamada ? { texto: curto(dados.chamada, LIMITE.chamada, "a chamada final"), em: dur - 1.5, ate: dur } : null;
  const fixo = dividido || C === "quadro";   // nesses, o título fica o vídeo inteiro; nos outros, só na abertura
  const primeiro = C === "mural" ? Math.min(...marcos.map((m) => m.em), ...apoio.map((a) => a.em), Infinity) : Infinity;
  const titulo = dados.titulo ? { texto: curto(dados.titulo, LIMITE.titulo, "o título"), em: 0.1, ate: fixo ? dur : Math.min(2.4, primeiro - 0.05) } : null;
  if (titulo && titulo.ate < 0.8) throw new Error("no mural com título, o primeiro destaque e a primeira imagem começam depois de 1 segundo");
  if ((C === "prova" && !titulo && !marcos.length && !apoio.length) || (C === "faixa" && !titulo && !apoio.length)) throw new Error("este estilo pede um título ou imagens para a parte de cima");
  const visiveis = marcos.filter((m) => !(fecho && cruza(m, fecho)));
  const calam = [...(C === "quadro" ? visiveis : []), ...(C === "recorte" && chamada ? [chamada] : [])];
  const blocos = (dados.legendas || []).map((b, k) => trecho({ ...b, texto: curto(b.texto, LIMITE.bloco, `o bloco ${k + 1} da legenda`), k }, `bloco ${k + 1} da legenda`)).filter((b) => !calam.some((c) => cruza(b, c)));

  // O título, do jeito de cada cena: onde fica, a largura que tem e o tamanho que cabe.
  const larguraTopo = Math.min(W - 16, 112), colQ = deitado ? W - (V.x + V.w) - 10 : W - 12, zw = deitado ? W * 0.5 - 12 : W - 12;
  const T = !titulo ? null : C === "prova" ? { larg: P.w - 16, tam: cabe(titulo.texto, 4.4, P.w - 16, (P.h * 0.26) / 1.4), css: `left:${px(P.x + 8)}; top:${px(P.y + P.h * (marcos.length ? 0.74 : 0.5))}; transform:translateY(-50%); text-align:center; line-height:1.55; font-weight:700;` }
    : C === "faixa" ? { larg: P.w - 14, tam: cabe(titulo.texto, 7, P.w - 14, P.h * (lado ? 0.48 : 0.6)), css: `left:${px(P.x + 7)}; top:${px(P.y + P.h * (lado ? 0.38 : 0.5))}; transform:translateY(-50%); text-align:center; line-height:1.1; font-weight:800; letter-spacing:-0.02em; color:${tema.claro};` }
    : C === "recorte" ? { larg: zw, tam: cabe(titulo.texto, 3.4, zw, 9), css: `left:${px(6)}; top:${px(5)}; text-align:center; line-height:1.15; font-weight:600; color:${tema.escuro}; opacity:.72;` }
    : C === "quadro" && deitado ? { larg: colQ, tam: cabe(titulo.texto, 6, colQ, H * 0.5), css: `left:${px(V.x + V.w + 5)}; top:${px(10)}; text-align:left; line-height:1.1; font-weight:800; letter-spacing:-0.02em; color:${tema.claro};` }
    : C === "quadro" ? { larg: colQ, tam: cabe(titulo.texto, 5.6, colQ, V.y - 8), css: `left:${px(6)}; bottom:${px(H - V.y + 2.5)}; text-align:center; line-height:1.1; font-weight:800; letter-spacing:-0.02em; color:${tema.claro};` }
    : { larg: larguraTopo, tam: cabe(titulo.texto, C === "mural" ? 8 : 6.4, larguraTopo, H * (C === "fundo" ? 0.14 : 0.2)), css: `left:${px((W - larguraTopo) / 2)}; top:${px(7)}; text-align:center; line-height:1.1; letter-spacing:-0.02em; color:${tema.claro}; ${C === "mural" ? `font-family:${letra(tema, true).replace(/"/g, "'")}; font-weight:300;` : "font-weight:800;"} ${sombra};` };
  const htmlTitulo = T && C !== "janela" ? `<div id="titulo" class="t-${C}" style="width:${px(T.larg)}; font-size:${px(T.tam)}; ${T.css}"><span class="in"><span class="cx" data-conferir="titulo">${comForte(titulo.texto, dados.destaque)}</span></span></div>` : "";

  // A janela de conversa: o título é a pergunta, os itens são as respostas. A letra encolhe até tudo caber.
  let htmlJanela = "", fj = 1;
  if (C === "janela") {
    // A largura que sobra para o texto conta o respiro do balão e o marcador, que crescem com a letra.
    const jw = P.w - 8, jh = P.h - 8, corpoH = jh - 5 - 7 - 3, wq = (f) => Math.max(8, (jw - 6) * 0.74 - 1.4 * 3.6 * f), wi = (f) => Math.max(8, jw - 7.6 - 2.35 * 3.6 * f);
    const alt = (f) => (titulo ? linhasDe(titulo.texto, 3.6 * f, wq(f)) * 3.6 * f * 1.22 + 2.4 * f + 1.6 : 0) + itens.reduce((s, it) => s + linhasDe(it.texto, 3.6 * f, wi(f)) * 3.6 * f * 1.22 + 2.4 * f + 1.4, 0);
    fj = ajustar(alt, corpoH, { max: 1.5, min: 0.6 });
    htmlJanela = `<div id="janela"><div class="barra"><i></i><i></i><i></i></div><div class="corpo" data-caixa="janela de conversa">${titulo ? `<div class="pg" id="pergunta"><span class="bl" data-conferir="titulo">${esc(titulo.texto)}</span></div>` : ""}${itens.map((it, k) => `<div class="ln" id="it${k}"><i class="mk"></i><span class="bl" data-conferir="item${k + 1}">${esc(it.texto)}</span></div>`).join("")}</div><div class="campo"><i></i></div></div>`;
  }

  // Os destaques: o número da prova (no painel), a palavra gigante do mural e as palavras em duas cores do quadro.
  const htmlMarco = (m, k) => {
    if (C === "prova") return `<div class="mc pv" id="mc${k}"><span class="in" data-conferir="destaque${k + 1}"><span class="num" style="font-size:${px(Math.min(P.h * 0.2, 14, (P.w - 16) / largura(m.texto)))}">${esc(m.texto)}</span><i class="traco"></i>${m.linha2 ? `<span class="l2">${esc(m.linha2)}</span>` : ""}</span></div>`;
    if (C === "mural") return `<div class="mc gigante" id="mc${k}"><span class="in"><span class="cx" data-conferir="destaque${k + 1}" style="font-size:${px(Math.min(H * 0.3, 34, (0.88 * W) / largura(m.texto)))}">${esc(m.texto)}</span></span></div>`;
    return `<div class="mc qd" id="mc${k}" style="font-size:${px(Math.min(V.h * 0.19, 17, (V.w * 0.92) / (Math.max(largura(m.texto), largura(m.linha2)) * 1.06)))}"><span class="in" data-conferir="destaque${k + 1}"><span class="l1">${esc(m.texto)}</span>${m.linha2 ? `<span class="l2">${esc(m.linha2)}</span>` : ""}</span></div>`;
  };

  // As imagens de apoio: no painel (prova e faixa), por cima da fala (mural) ou dentro do quadro.
  const zonaApoio = dividido ? P : V;
  const htmlApoio = apoio.map((a, k) => `<div class="ap" id="ap${k}" style="${caixa(zonaApoio)}"><img src="${a.src}" alt="" /></div>`).join("");

  // O mural: as fotos (ou os bilhetes) em grade, cada uma com um alfinete, girada um pouco.
  const giro = [-3, 2.5, 2, -2.5];
  let htmlMural = "";
  if (fecho) {
    const n = fotos.length, cols = deitado ? n : n <= 2 ? 1 : 2, fil = Math.ceil(n / cols);
    const my = chamada ? H * 0.17 : H * 0.07, mh = H * 0.8 - my, cw = (W - 8) / cols, ch = mh / fil, fh = Math.min(ch * 0.9, cw * 0.9 * 1.2), fw = fh / 1.2, sobra = n % cols;
    htmlMural = `<div id="mural">${fotos.map((f, k) => { const cx = sobra && k >= n - sobra ? W / 2 + cw * (k - (n - sobra) - (sobra - 1) / 2) : 4 + cw * ((k % cols) + 0.5), cy = my + ch * (Math.floor(k / cols) + 0.5);
      return `<div class="ft" id="ft${k}" style="left:${px(cx - fw / 2)}; top:${px(cy - fh / 2)}; width:${px(fw)}; height:${px(fh)}"><i class="pino"></i>${f.src ? `<img src="${f.src}" alt="" />` : `<span class="nt"><span data-conferir="bilhete${k + 1}" style="font-size:${px(Math.min(fh * 0.26, (fw * 0.78) / largura(f.texto)))}">${esc(f.texto)}</span></span>`}</div>`; }).join("")}</div>`;
  }

  // A legenda. No estilo de fundo claro ela vira a palavra enorme com o resto da frase pequeno em cima.
  const tg = (s) => Math.min(deitado ? 20 : 24, H * (deitado ? 0.2 : 0.14), (zw * 0.9) / (largura(s) * 0.84));
  // A palavra forte leva junto a pontuação colada nela; o resto da frase fica pequeno em cima.
  const partes = (b) => { const i = b.forte ? b.texto.indexOf(b.forte) : -1; if (i < 0) return { ant: "", gr: b.texto };
    const fim = i + b.forte.length + (b.texto.slice(i + b.forte.length).match(/^[.,;:!?]+/) || [""])[0].length;
    return { ant: (b.texto.slice(0, i) + " " + b.texto.slice(fim)).replace(/\s+/g, " ").trim(), gr: b.texto.slice(i, fim) }; };
  const htmlBloco = (b) => {
    const maior = Math.max(...String(b.texto).split(/\s+/).map(largura)), tl = Math.min(L.tam, (L.w * 0.9) / (maior * 0.84));
    if (C !== "recorte") return `<div class="lg" id="lg${b.k}"${tl < L.tam ? ` style="font-size:${px(tl)}"` : ""}><span class="in" data-conferir="legenda${b.k + 1}"><span class="tx">${comForte(b.texto, b.forte)}</span></span></div>`;
    const p = partes(b);
    return `<div class="lg" id="lg${b.k}"><span class="in" data-conferir="legenda${b.k + 1}">${p.ant ? `<span class="ant">${esc(p.ant)}</span>` : ""}<span class="gr" style="font-size:${px(tg(p.gr))}"><i class="c1"></i><i class="c2"></i>${esc(p.gr)}</span></span></div>`;
  };
  const Fy = P && !lado ? P.h : H - 8, Fw = Math.min(W - 12, 74);   // a faixa escura do estilo "faixa"
  const L = C === "faixa" ? { x: (W - Fw) / 2, w: Fw, y: Fy, tam: 5, peso: 800 } : C === "fundo" ? { x: 6, w: (deitado && !recortada ? V.x : W) - 12, y: H * (deitado ? (recortada ? 0.27 : 0.38) : 0.31), tam: 4.4, peso: 700 }
    : C === "quadro" ? { x: V.x + 4, w: V.w - 8, y: V.y + V.h - 7, tam: 4.2, peso: 700 } : C === "mural" ? { x: 6, w: W - 12, y: H * 0.87, tam: 4.4, peso: 600 }
    : { x: V.x + 5, w: V.w - 10, y: V.y + V.h * (C === "janela" ? 0.8 : 0.62), tam: 4.6, peso: 700 };

  // A chamada final: cobre o painel nos estilos divididos; nos outros, fica onde o título ficava (ou embaixo do quadro).
  const tc = !chamada ? 0 : dividido ? Math.min(9, (P.w - 12) / (chamada.texto.length * 0.64)) : C === "recorte" ? Math.min(9, zw / (chamada.texto.length * 0.62))
    : C === "quadro" ? Math.min(deitado ? 7 : Math.min(7.5, H - (V.y + V.h) - 5), colQ / (chamada.texto.length * 0.7)) : Math.min(6, larguraTopo / (chamada.texto.length * 0.66));
  const cssChamada = dividido ? `${caixa(P)}; background:${tema.principal}; color:${tema.claro}; align-items:center; justify-content:center; font-weight:800;`
    : C === "recorte" ? `left:${px(6)}; width:${px(zw)}; ${deitado ? `top:${px(H * 0.5)}; transform:translateY(-50%)` : `bottom:${px(H - V.y + 2)}`}; text-align:center; color:${tema.escuro}; font-weight:800;`
    : C === "quadro" && deitado ? `left:${px(V.x + V.w + 5)}; bottom:${px(10)}; width:${px(colQ)}; text-align:left; color:${tema.principal}; font-weight:900; text-transform:uppercase;`
    : C === "quadro" ? `left:${px(6)}; width:${px(colQ)}; top:${px(V.y + V.h + 2)}; text-align:center; color:${tema.principal}; font-weight:900; text-transform:uppercase;`
    : `left:${px((W - larguraTopo) / 2)}; width:${px(larguraTopo)}; top:${px(7)}; text-align:center; color:${tema.claro}; font-weight:800; ${sombra};`;

  // A gravação: recortada entra inteira; sem recorte, o fundo claro esfuma a borda e o fundo trocado põe numa moldura.
  const some = (lados) => `-webkit-mask-image:${lados}; mask-image:${lados};`;
  const cssVideo = `position:absolute; ${caixa(V)}; object-fit:cover; object-position:50% ${C === "fundo" && recortada ? 78 : 35}%;` + (C === "quadro" ? ` border-radius:${px(4)};`
    : C === "recorte" && recortada ? ` ${some(`linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 7%, rgba(0,0,0,1) 93%, rgba(0,0,0,0) 100%), linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 6%, rgba(0,0,0,1) 78%, rgba(0,0,0,0) 99%)`)} -webkit-mask-composite:source-in; mask-composite:intersect;`
    : C === "recorte" ? ` ${some(`radial-gradient(ellipse 50% 50% at 50% 50%, rgba(0,0,0,1) 56%, rgba(0,0,0,0) 100%)`)}`
    : C === "fundo" && !recortada ? ` border-radius:${px(4)} ${px(4)} 0 0; border:${px(0.5)} solid ${tema.claro}; border-bottom:0; box-shadow:0 0 ${px(4)} rgba(0,0,0,.45);` : "");
  const avisos = (C === "recorte" || C === "fundo") && !recortada ? ["a gravação entrou sem recorte: a pessoa aparece numa moldura, e não solta sobre o fundo."] : [];

  const corpo = `${C === "recorte" ? `<div id="chao"></div>` : ""}${fundo ? `<img id="fundo" src="${fundo}" alt="" />` : ""}
${gravacao(g, cssVideo)}
${P ? `<div id="painel" class="p-${C}" style="${caixa(P)}">${C === "prova" ? ["se", "sd", "ie", "id"].map((c) => `<i class="canto ${c}"></i>`).join("") : ""}${htmlJanela}</div>` : ""}
${C === "faixa" ? htmlTitulo : ""}${htmlApoio}${htmlMural}
${C === "faixa" ? "" : htmlTitulo}
${visiveis.map(htmlMarco).join("\n")}
${C === "faixa" && blocos.length ? `<div id="faixa"></div>` : ""}
${blocos.map(htmlBloco).join("\n")}
${chamada ? `<div id="chamada" style="${cssChamada}"><span class="in"><span class="cx" data-conferir="chamada"${dividido ? " data-pode-sobrepor" : ""} style="font-size:${px(tc)}">${esc(chamada.texto)}</span></span></div>` : ""}`;

  const caixaDeTexto = (fundoDaCaixa, cor) => `background:${fundoDaCaixa}; color:${cor}; padding:.16em .42em; -webkit-box-decoration-break:clone; box-decoration-break:clone;`;
  const quadriculado = (cor, passo) => `background-image:linear-gradient(${cor} 1px, transparent 1px), linear-gradient(90deg, ${cor} 1px, transparent 1px); background-size:${px(passo)} ${px(passo)};`;
  const estilo = `
.ap, .lg, .mc, #titulo, #chamada, #mural { display:none; }
img { display:block; }
.in, .cx { display:inline-block; max-width:100%; }
#chao { position:absolute; inset:0; background:${tema.claro}; }
#fundo { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
#painel { position:absolute; overflow:hidden; background:${tema.escuro}; }
#painel.p-janela { background:${tema.claro}; ${quadriculado("rgba(0,0,0,.06)", 3)} }
.canto { position:absolute; width:${px(3)}; height:${px(3)}; border:0 solid ${tema.cinza}; }
.canto.se { left:${px(4)}; top:${px(4)}; border-width:${px(0.3)} 0 0 ${px(0.3)}; } .canto.sd { right:${px(4)}; top:${px(4)}; border-width:${px(0.3)} ${px(0.3)} 0 0; }
.canto.ie { left:${px(4)}; bottom:${px(4)}; border-width:0 0 ${px(0.3)} ${px(0.3)}; } .canto.id { right:${px(4)}; bottom:${px(4)}; border-width:0 ${px(0.3)} ${px(0.3)} 0; }
.ap { position:absolute; overflow:hidden; ${C === "quadro" ? `border-radius:${px(4)};` : ""} }
.ap img { width:100%; height:100%; object-fit:cover; }
#titulo { position:absolute; overflow-wrap:anywhere; }
#titulo b { color:${tema.principal}; font-weight:inherit; }
#titulo.t-prova .cx { display:inline; ${caixaDeTexto(tema.claro, tema.escuro)} border-radius:.3em; }
#titulo.t-prova b, #titulo.t-recorte b { color:inherit; }
#titulo.t-fundo b { color:inherit; box-shadow:inset 0 -.14em 0 ${tema.principal}; }
#titulo.t-mural b { color:inherit; font-style:italic; }
#janela { position:absolute; left:${px(4)}; top:${px(4)}; right:${px(4)}; bottom:${px(4)}; display:flex; flex-direction:column; background:${tema.claro}; border:${px(0.2)} solid rgba(0,0,0,.14); border-radius:${px(2.4)}; box-shadow:0 ${px(0.8)} ${px(3)} rgba(0,0,0,.14); overflow:hidden; }
.barra { flex:none; height:${px(5)}; display:flex; align-items:center; gap:${px(1)}; padding:0 ${px(2.2)}; border-bottom:${px(0.2)} solid rgba(0,0,0,.1); }
.barra i { width:${px(1.5)}; height:${px(1.5)}; border-radius:50%; background:${tema.cinza}; } .barra i:first-child { background:${tema.principal}; } .barra i:nth-child(2) { background:${tema.secundaria}; }
.corpo { flex:1; min-height:0; display:flex; flex-direction:column; gap:${px(1.4)}; padding:${px(1.6)} ${px(3)} 0; font-size:${px(3.6 * fj)}; line-height:1.22; color:${tema.escuro}; overflow:hidden; }
.pg { display:flex; justify-content:flex-end; opacity:0; }
.pg .bl { max-width:74%; background:${tema.principal}; color:${tema.claro}; font-weight:600; }
.ln { display:flex; align-items:flex-start; gap:${px(1.6)}; opacity:0; }
.mk { flex:none; width:.95em; height:.95em; margin-top:.5em; border-radius:.24em; background:${tema.principal}; }
.bl { display:inline-block; min-width:0; padding:.33em .7em; border-radius:.7em; background:rgba(0,0,0,.07); font-weight:500; overflow-wrap:anywhere; }
.campo { flex:none; height:${px(4.6)}; margin:${px(1.2)} ${px(3)}; border:${px(0.2)} solid rgba(0,0,0,.18); border-radius:${px(2.3)}; display:flex; align-items:center; justify-content:flex-end; padding:0 ${px(0.8)}; }
.campo i { width:${px(3)}; height:${px(3)}; border-radius:50%; background:${tema.principal}; }
.mc { position:absolute; text-align:center; color:${tema.claro}; line-height:1; white-space:nowrap; }
.mc.pv { left:${px(P ? P.x : 0)}; width:${px(P ? P.w : W)}; top:${px(P ? P.y + P.h * 0.4 : 0)}; transform:translateY(-50%); ${sombra}; }
.mc.pv .in { display:inline-flex; flex-direction:column; align-items:center; }
.num { font-weight:800; letter-spacing:-0.03em; }
.traco { display:block; width:62%; height:${px(0.6)}; margin-top:${px(1)}; background:${tema.principal}; border-radius:${px(0.3)}; transform-origin:left center; }
.mc.pv .l2 { margin-top:${px(1.4)}; font-size:${px(3.4)}; font-weight:600; }
.mc.gigante { left:0; right:0; top:${px(H * 0.34)}; transform:translateY(-50%); font-family:${letra(tema, true)}; font-weight:300; text-transform:uppercase; letter-spacing:-0.03em; text-shadow:0 0 ${px(3)} rgba(0,0,0,.55), 0 ${px(0.4)} ${px(1)} rgba(0,0,0,.6); }
.mc.gigante .cx { transform:scaleX(.8); }
.mc.qd { left:${px(V.x)}; width:${px(V.w)}; top:${px(V.y + V.h * 0.56)}; transform:translateY(-50%); font-weight:900; text-transform:uppercase; letter-spacing:-0.02em; line-height:.98; ${contorno}; }
.mc.qd .in { transform:scaleX(.8); }
.mc.qd .l1, .mc.qd .l2 { display:block; } .mc.qd .l2 { color:${tema.principal}; }
#mural { position:absolute; inset:0; background:radial-gradient(rgba(0,0,0,.2) 16%, transparent 18%) 0 0 / ${px(1.3)} ${px(1.3)}, linear-gradient(rgba(0,0,0,.3), rgba(0,0,0,.52)), ${tema.principal}; }
.ft { position:absolute; background:${tema.claro}; padding:${px(1)} ${px(1)} ${px(3.2)}; box-shadow:0 ${px(0.8)} ${px(2.6)} rgba(0,0,0,.5); opacity:0; }
.ft img { width:100%; height:100%; object-fit:cover; }
.pino { position:absolute; left:50%; top:${px(-1.3)}; width:${px(2.6)}; height:${px(2.6)}; margin-left:${px(-1.3)}; border-radius:50%; background:${tema.secundaria}; box-shadow:0 ${px(0.4)} ${px(0.8)} rgba(0,0,0,.5), inset ${px(-0.4)} ${px(-0.4)} 0 rgba(0,0,0,.2); }
.nt { display:flex; width:100%; height:100%; align-items:center; justify-content:center; color:${tema.escuro}; font-family:${letra(tema, true)}; font-weight:300; text-transform:uppercase; letter-spacing:-0.02em; white-space:nowrap; }
#faixa { position:absolute; left:0; width:100%; top:${px(Fy - 8)}; height:${px(16)}; background:${tema.escuro}; }
.lg { position:absolute; left:${px(L.x)}; width:${px(L.w)}; top:${px(L.y)}; transform:translateY(-50%); text-align:center; font-weight:${L.peso}; font-size:${px(L.tam)}; line-height:${C === "fundo" ? 1.6 : C === "faixa" ? 1.1 : 1.14}; color:${tema.claro}; }
.lg .in { overflow-wrap:anywhere; ${C === "faixa" || C === "fundo" || C === "recorte" ? "" : C === "mural" ? sombra : contorno}; }
.lg b { font-weight:inherit; ${C === "faixa" ? `color:${tema.principal};` : C === "fundo" ? `font-family:${letra(tema, true)}; font-style:italic; font-weight:300; font-size:1.08em;` : `box-shadow:inset 0 -.14em 0 ${tema.principal};`} }
${C === "fundo" ? `.lg .in { padding:0 .45em; } .lg .tx { ${caixaDeTexto(tema.escuro, tema.claro)} }` : ""}
${C === "recorte" ? `.lg { left:${px(deitado ? 6 : 6)}; width:${px(zw)}; top:auto; transform:none; ${deitado ? `top:${px(H * 0.5)}; transform:translateY(-50%);` : `bottom:${px(H - V.y + 0.5)};`} color:${tema.escuro}; line-height:1.05; }
.lg .in { display:inline-flex; flex-direction:column; align-items:center; gap:${px(0.8)}; }
.ant { font-size:${px(3.4)}; font-weight:500; }
.gr { position:relative; font-weight:300; letter-spacing:-0.045em; white-space:nowrap; padding:0 .14em; }
.gr i { position:absolute; width:.2em; height:.2em; border:0 solid ${tema.principal}; }
.gr .c1 { right:0; top:.04em; border-width:.05em .05em 0 0; } .gr .c2 { left:0; bottom:.04em; border-width:0 0 .05em .05em; }` : ""}
#chamada { position:absolute; line-height:1.1; white-space:nowrap; }
${C === "recorte" ? `#chamada .cx { box-shadow:inset 0 -.14em 0 ${tema.principal}; }` : ""}`;

  // A animação. Cada coisa aparece (display) no começo do seu trecho e some no fim; o que entra, entra curto.
  const mostra = (sel, x, como = "block") => `tl.set("${sel}", {display:"${como}"}, ${n2(x.em)});${x.ate < dur - 0.02 ? ` tl.set("${sel}", {display:"none"}, ${n2(x.ate)});` : ""}`;
  const entra = (sel, em, de = `opacity:0, y:${U(1.2)}`, d = 0.16) => `tl.fromTo("${sel}", {${de}}, {opacity:1, x:0, y:0, scale:1, duration:${d}, ease:"power3.out"}, ${n2(em)});`;
  const linhas = [];
  if (htmlTitulo) linhas.push(mostra("#titulo", titulo), entra("#titulo .in", titulo.em, `opacity:0, y:${U(2.4)}`, 0.4));
  if (C === "janela") {
    if (titulo) linhas.push(`tl.fromTo("#pergunta", {opacity:0, y:${U(1.5)}}, {opacity:1, y:0, duration:0.25, ease:"power3.out"}, 0.3);`);
    itens.forEach((it, k) => linhas.push(`tl.fromTo("#it${k}", {opacity:0, y:${U(1.5)}}, {opacity:1, y:0, duration:0.25, ease:"power3.out"}, ${n2(it.em)});`));
  }
  blocos.forEach((b) => linhas.push(mostra(`#lg${b.k}`, b), entra(`#lg${b.k} .in`, b.em, C === "recorte" ? "opacity:0, scale:0.94" : undefined)));
  visiveis.forEach((m, k) => {
    linhas.push(mostra(`#mc${k}`, m), entra(`#mc${k} .in`, m.em, C === "prova" ? `opacity:0, y:${U(2)}` : "opacity:0, scale:1.12", 0.22));
    if (C === "prova") linhas.push(`tl.fromTo("#mc${k} .traco", {scaleX:0}, {scaleX:1, duration:0.35, ease:"power2.out"}, ${n2(m.em + 0.12)});`);
  });
  apoio.forEach((a, k) => linhas.push(mostra(`#ap${k}`, a), `tl.fromTo("#ap${k}", {opacity:0}, {opacity:1, duration:0.18}, ${n2(a.em)});`, `tl.fromTo("#ap${k} img", {scale:1.1}, {scale:1, duration:${n2(a.ate - a.em)}, ease:"none"}, ${n2(a.em)});`));
  if (fecho) {
    linhas.push(mostra("#mural", fecho), `tl.fromTo("#mural", {opacity:0}, {opacity:1, duration:0.25}, ${n2(fecho.em)});`);
    fotos.forEach((_, k) => linhas.push(`tl.fromTo("#ft${k}", {opacity:0, y:${U(-5)}, scale:1.12, rotation:${giro[k] * 3}}, {opacity:1, y:0, scale:1, rotation:${giro[k]}, duration:0.3, ease:"back.out(1.5)"}, ${n2(fecho.em + 0.25 + k * Math.min(0.4, 1.4 / fotos.length))});`));
  }
  if (chamada) linhas.push(mostra("#chamada", chamada, dividido ? "flex" : "block"), entra("#chamada .in", chamada.em, `opacity:0, y:${U(2)}`, 0.3));

  // Os instantes em que a conferência de borda olha: o meio de cada texto que aparece, e o fim.
  const meio = (x) => +((x.em + Math.min(x.ate, dur)) / 2).toFixed(2);
  const instantes = [...new Set([titulo && +Math.min(1.2, titulo.ate - 0.1).toFixed(2), ...blocos.map(meio), ...visiveis.map((m) => +(m.ate - 0.05).toFixed(2)), ...apoio.map(meio), ...itens.map((it) => +Math.min(dur - 0.1, it.em + 0.4).toFixed(2)), +(dur - 0.1).toFixed(2)].filter((t) => t || t === 0))];
  return { html: moldura({ r, tema, duracao: dur, estilo, corpo, animacao: linhas.join("\n") }), duracao: dur, instantes, avisos };
}

// O exemplo que vira a demonstração, por cena. As gravações e as imagens são as de exemplo, feitas por código em public/demo/.
const FALA = [{ texto: "Eu postava todo dia", em: 0.2, ate: 1.1 }, { texto: "e ninguém via.", forte: "ninguém", em: 1.1, ate: 2.0 }, { texto: "Mudei uma coisa:", forte: "Mudei", em: 2.0, ate: 2.8 },
  { texto: "a primeira frase.", forte: "frase", em: 2.8, ate: 3.8 }, { texto: "Em trinta dias,", forte: "trinta", em: 3.8, ate: 4.5 }, { texto: "doze mil pessoas", forte: "doze mil", em: 4.5, ate: 5.4 }, { texto: "chegaram.", em: 5.4, ate: 6.2 }];
const img = (n, em, ate) => ({ arquivo: `public/demo/apoio-${n}.jpg`, em, ate });
export const demo = (pele, formato) => {
  const C = pele.cena, video = C === "recorte" ? "rosto-recortado" : C === "fundo" ? (formato === "16x9" ? "rosto-sobre-fundo-deitado" : "rosto-sobre-fundo") : "rosto-neutro";
  return { gravacao: { arquivo: `public/demo/${video}.mp4`, duracao: 7, recortada: C === "recorte" || C === "fundo" }, titulo: "O que mudou o meu vídeo", destaque: "mudou", chamada: "Comente FRASE", legendas: FALA,
    marcos: C === "prova" ? [{ texto: "12 mil", linha2: "pessoas novas", em: 0.3, ate: 2.0 }] : C === "mural" ? [{ texto: "Frase", em: 3.2, ate: 4.1 }] : [{ texto: "A primeira", linha2: "frase", em: 2.8, ate: 3.8 }, { texto: "12 mil", linha2: "pessoas", em: 4.5, ate: 5.4 }],
    apoio: C === "mural" ? [img(1, 1.3, 2.2), img(2, 2.2, 3.1), img(3, 3.1, 3.2)] : C === "quadro" ? [img(3, 2.0, 2.8)] : C === "faixa" ? [img(1, 1.4, 3.0), img(2, 3.0, 4.4), img(3, 4.4, 5.5)] : [img(1, 2.0, 2.9), img(2, 2.9, 3.8)],
    itens: [{ texto: "Abra pela dor", em: 1.2 }, { texto: "Uma ideia só", em: 2.6 }, { texto: "Peça uma ação", em: 4.0 }] };
};
// O exemplo de aperto: tudo no limite que o preparo permite, e a gravação sem recorte. Se isto cabe, o dado de verdade cabe.
export const aperto = () => ({ gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7, recortada: false }, titulo: "Planejamento estratégico de comunicação institucional hoje", destaque: "estratégico", chamada: "Comente RESPONSABILIDADE",
  legendas: ["Responsabilização mútua", "internacionalização já", "desenvolvimento pessoal", "sustentabilidade real", "acompanhamento diário", "compartilhamento livre", "Extraordinariamente bom"].map((texto, k) => ({ texto, forte: texto.split(" ")[0], em: 0.2 + k * 0.9, ate: 1.1 + k * 0.9 })),
  marcos: [{ texto: "Extraordinária", linha2: "acompanhamento", em: 1.2, ate: 2.0 }, { texto: "1.234.567,89 %", linha2: "desenvolvendo.", em: 2.6, ate: 3.6 }],
  apoio: [img(1, 2.0, 2.6), img(2, 2.6, 3.2), img(3, 3.2, 3.8)],
  itens: ["Responsabilização de cada fornecedor hoje", "Internacionalização da marca em dois anos", "Sustentabilidade de toda a cadeia de valor", "Desenvolvimento profissional do time todo", "Acompanhamento semanal de cada resultado"].map((texto, k) => ({ texto: texto.slice(0, 40), em: 0.6 + k * 1.1 })) });
