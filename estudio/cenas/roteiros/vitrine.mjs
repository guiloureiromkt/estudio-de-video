// Roteiro "vitrine": cada frase aparece com uma cara diferente, uma depois da outra. Não precisa de gravação.
// dados: { frases: [{texto, em?}], chamada, gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "sequencia" }
//   sequencia: letra gigante, painel escuro, cartão na cor principal, cartaz de raios e planta de projeto, nessa ordem,
//              com uma barra de progresso embaixo; a chamada fecha num botão.
// As caras são redesenhadas aqui, em versão curta: cada roteiro do pacote monta uma página inteira com o seu próprio
// tempo, então não dá para emendar pedaços de outros estilos pelo identificador.
import { esc, gravacao, letra, moldura } from "../base.mjs";
import { encaixar, luz } from "./letra.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 3 a 5, até 32 letras cada. chamada (até 24 letras): a do pedido, quando houver. Este estilo não tem título.
A última palavra de cada frase sai em destaque: termine a frase na palavra que importa.
Sem narração, não preencha "em": cada frase fica 2,2 segundos na tela. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const MONO = `ui-monospace, "DejaVu Sans Mono", "Courier New", monospace`;   // toda letra de máquina tem 0,6 de largura: a conta não depende de qual delas a máquina tem

// Letra de máquina: quebra por colunas e acha o maior tamanho que cabe (tudo em unidades u).
function encaixarMono(texto, w, h, { max = 5, min = 2.2, entre = 1.3 } = {}) {
  const palavras = String(texto).trim().split(/\s+/);
  for (let tam = max; tam >= min - 1e-9; tam -= 0.1) {
    const cols = Math.floor(w / (0.6 * tam)), linhas = []; let a = "";
    for (const p of palavras) { const t = a ? `${a} ${p}` : p; if ([...t].length <= cols || !a) a = t; else { linhas.push(a); a = p; } }
    linhas.push(a);
    if (linhas.every((l) => [...l].length <= cols) && linhas.length * tam * entre <= h) return { tam: +tam.toFixed(1), linhas };
  }
  return { tam: min, linhas: [String(texto).trim()] };
}

export function montar({ r, tema, pele, dados }) {
  if (pele.cena !== "sequencia") throw new Error(`o roteiro vitrine não conhece a cena "${pele.cena}"`);
  if (!Array.isArray(dados.frases) || dados.frases.length < 3 || dados.frases.length > 5) throw new Error("o roteiro vitrine pede de 3 a 5 frases");
  dados.frases.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 32) throw new Error(`a frase ${k + 1} tem mais de 32 letras: "${f.texto}"`); });
  if (dados.titulo) throw new Error("o roteiro vitrine não tem título: tire o título do pedido ou passe o texto para a primeira frase");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");
  const fr = dados.frases.map((f) => String(f.texto).trim()), n = fr.length, chamada = dados.chamada ? String(dados.chamada).trim() : "";

  // O tempo: cada frase fica na tela até a próxima, e a chamada fecha.
  const em = dados.frases.map((f, k) => typeof f.em === "number" ? f.em : +(0.4 + k * 2.2).toFixed(2));
  const duracao = g ? g.duracao : +(0.4 + n * 2.2 + (chamada ? 2.0 : 0.4)).toFixed(2);
  const fecho = chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.6 : 0.3) || t > fecho - 0.6) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,6 segundo, e a primeira entra depois de 0,3`); });
  const ate = em.map((t, k) => (k < n - 1 ? em[k + 1] : fecho));
  const telas = [...fr.map((_, k) => ({ em: em[k], ate: ate[k] })), ...(chamada ? [{ em: fecho, ate: duracao, fim: true }] : [])], N = telas.length;

  const P = tema.principal, S = tema.secundaria, C = tema.claro, E = tema.escuro;
  const sobre = (cor) => (luz(cor) > 0.45 ? E : C), noEscuro = luz(S) > 0.16 ? S : C;
  const U = (v) => +(v * u).toFixed(1);
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;
  const ln = (o) => o.linhas.map((l) => `<span class="ln">${esc(l)}</span>`).join("");
  const comDestaque = (o) => o.linhas.map((l, i) => { const p = l.split(" ");
    if (i < o.linhas.length - 1) return `<span class="ln">${esc(l)}</span>`;
    return p.length > 1 || o.linhas.length > 1 ? `<span class="ln">${esc(p.slice(0, -1).join(" "))} <b>${esc(p[p.length - 1])}</b></span>` : `<span class="ln"><b>${esc(l)}</b></span>`; }).join("");
  const num = (k) => `<div class="num">${String(k + 1).padStart(2, "0")}/${String(N).padStart(2, "0")}</div>`;
  const Z = { x: 8, y: H * 0.17, w: W - 16, h: H * 0.64 };
  const serifa = letra(tema, true).replace(/"/g, "'");

  // As cinco caras, na ordem. Cada uma devolve o que vai dentro da tela e como o texto entra.
  const CARAS = [
    (t, k) => { const o = encaixar(t, W - 14, H * 0.62, { alta: true, max: 26, min: 3, entre: 0.94, espaco: -0.03 });
      return { classe: "gigante", corpo: `${num(k)}<div class="fz" style="${ret({ x: 7, y: H * 0.19, w: W - 14, h: H * 0.62 })}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div>`,
        entra: `tl.fromTo("#t${k} .ln", {x:${-U(8)}, opacity:0}, {x:0, opacity:1, duration:0.3, ease:"power3.out", stagger:0.07}, ${(em[k] + 0.12).toFixed(2)});` }; },
    (t, k) => { const o = encaixar(t, W - 26, H * 0.5, { max: 11, min: 3, entre: 1.14 });
      return { classe: "painel", corpo: `${num(k)}<div class="cantos"><i></i><i></i><i></i><i></i></div><div class="fz" style="${ret({ x: 13, y: H * 0.25, w: W - 26, h: H * 0.5 })}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div>`,
        entra: `tl.fromTo("#t${k} .tx", {scale:0.9, opacity:0}, {scale:1, opacity:1, duration:0.35, ease:"power3.out"}, ${(em[k] + 0.15).toFixed(2)}); tl.fromTo("#t${k} .cantos", {scale:1.08, opacity:0}, {scale:1, opacity:1, duration:0.4, ease:"power2.out"}, ${(em[k] + 0.1).toFixed(2)});` }; },
    (t, k) => { const o = encaixar(t, (W - 16) * 0.72, H * 0.4, { max: 9.4, min: 3, entre: 1.12 });
      return { classe: "cartao", corpo: `${num(k)}<div class="fz" style="${ret(Z)}"><div class="carta"><u></u><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div></div>`,
        entra: `tl.fromTo("#t${k} .carta", {y:${-U(H * 0.5)}, rotation:-14}, {y:0, rotation:-2, duration:0.45, ease:"back.out(1.3)"}, ${(em[k] + 0.1).toFixed(2)});` }; },
    (t, k) => { const o = encaixar(t, W - 16, H * 0.3, { alta: true, max: 12, min: 3, entre: 1 });
      return { classe: "cartaz", corpo: `<div class="raios"></div>${num(k)}<div class="faixa" style="top:${px(H * 0.31)};height:${px(H * 0.38)}"></div><div class="fz" style="${ret({ x: 8, y: H * 0.35, w: W - 16, h: H * 0.3 })}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div>`,
        entra: `tl.fromTo("#t${k} .faixa", {scaleX:0}, {scaleX:1, duration:0.3, ease:"power3.out"}, ${(em[k] + 0.1).toFixed(2)}); tl.fromTo("#t${k} .tx", {opacity:0, y:${U(2)}}, {opacity:1, y:0, duration:0.25, ease:"power3.out"}, ${(em[k] + 0.3).toFixed(2)});
tl.fromTo("#t${k} .raios", {rotation:0}, {rotation:24, duration:${(ate[k] - em[k] + 0.4).toFixed(2)}, ease:"none"}, ${em[k]});` }; },
    (t, k) => { const o = encaixarMono(t, W - 28, H * 0.34, { max: 7.4, min: 2.4 });
      return { classe: "planta", corpo: `<div class="malha"></div>${num(k)}<div class="cota" style="left:${px(14)};top:${px(H * 0.3)};width:${px(W - 28)}"><i></i><span>${t.length} letras</span><i></i></div><div class="fz" style="${ret({ x: 14, y: H * 0.36, w: W - 28, h: H * 0.34 })}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div>`,
        entra: `tl.fromTo("#t${k} .cota", {scaleX:0}, {scaleX:1, duration:0.4, ease:"power2.out"}, ${(em[k] + 0.1).toFixed(2)}); tl.fromTo("#t${k} .tx", {opacity:0}, {opacity:1, duration:0.24, ease:"steps(3)"}, ${(em[k] + 0.3).toFixed(2)});` }; },
  ];
  const feitas = fr.map((t, k) => CARAS[k](t, k));
  const Fim = chamada ? encaixar(chamada, W - 16 - 14, H * 0.22, { alta: true, max: 9, min: 2.8, entre: 1.04 }) : null;
  // Cada tela entra por cima da anterior, abrindo de um lado; a anterior some quando a de cima já cobriu tudo.
  const ABRE = ["inset(0 100% 0 0)", "inset(0 0 100% 0)", "inset(0 0 0 100%)", "inset(100% 0 0 0)"];
  const corpo = `${feitas.map((f, k) => `<div class="tela ${f.classe}" id="t${k}" style="z-index:${k + 1}">${f.corpo}</div>`).join("\n")}
${Fim ? `<div class="tela fim" id="t${n}" style="z-index:${n + 1}">${num(n)}<div class="fz" style="${ret(Z)}"><div class="anel"></div><div class="botao" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div></div>` : ""}
<div id="trilho"><i id="feito"></i></div>`;
  const css = `.tela { position:absolute; inset:0; display:none; overflow:hidden; }
.num { position:absolute; left:${px(7)}; top:${px(6)}; font-family:${MONO}; font-weight:600; font-size:${px(2.2)}; letter-spacing:.12em; line-height:1.2; opacity:.7; }
.fz { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; }
.gigante { background:${C}; color:${E}; } .gigante .fz { justify-content:flex-start; text-align:left; } .gigante .tx { font-weight:900; text-transform:uppercase; line-height:.94; letter-spacing:-.03em; } .gigante b { font-weight:inherit; color:${P}; }
.painel { background:${E}; color:${C}; } .painel .tx { font-weight:600; line-height:1.14; } .painel b { font-family:${serifa}; font-style:italic; font-weight:500; color:${noEscuro}; }
.cantos { position:absolute; inset:${px(11)} ${px(7)}; } .cantos i { position:absolute; width:${px(4)}; height:${px(4)}; border:0 solid ${tema.cinza}; }
.cantos i:nth-child(1) { left:0; top:0; border-width:${px(0.3)} 0 0 ${px(0.3)}; } .cantos i:nth-child(2) { right:0; top:0; border-width:${px(0.3)} ${px(0.3)} 0 0; } .cantos i:nth-child(3) { left:0; bottom:0; border-width:0 0 ${px(0.3)} ${px(0.3)}; } .cantos i:nth-child(4) { right:0; bottom:0; border-width:0 ${px(0.3)} ${px(0.3)} 0; }
.cartao { background:${P}; color:${sobre(P)}; } .carta { position:relative; padding:${px(7)} ${px(6)} ${px(6)}; background:${C}; color:${E}; border-radius:${px(2)}; box-shadow:${px(1.2)} ${px(1.6)} 0 ${E}; rotate:-2deg; } .carta u { position:absolute; left:${px(6)}; top:${px(3)}; width:${px(5)}; height:${px(1.4)}; background:${S}; }
.cartao .tx { font-weight:800; line-height:1.12; text-align:left; } .cartao b { font-weight:inherit; color:${P}; }
.cartaz { background:${C}; color:${C}; } .raios { position:absolute; left:50%; top:50%; width:${px(Math.hypot(W, H) * 1.1)}; height:${px(Math.hypot(W, H) * 1.1)}; margin:${px(-Math.hypot(W, H) * 0.55)} 0 0 ${px(-Math.hypot(W, H) * 0.55)}; background:repeating-conic-gradient(${P} 0 9deg, ${C} 9deg 18deg); }
.cartaz .num { color:${E}; background:${C}; padding:0 ${px(1)}; opacity:1; } .faixa { position:absolute; left:0; width:100%; background:${E}; } .cartaz .tx { font-weight:900; text-transform:uppercase; line-height:1; } .cartaz b { font-weight:inherit; color:${noEscuro}; }
.planta { background:${E}; color:${C}; } .malha { position:absolute; inset:0; opacity:.4; background-image:linear-gradient(${P} ${px(0.2)}, transparent ${px(0.2)}), linear-gradient(90deg, ${P} ${px(0.2)}, transparent ${px(0.2)}); background-size:${px(6)} ${px(6)}; }
.planta .fz { justify-content:flex-start; text-align:left; } .planta .tx { font-family:${MONO}; font-weight:700; line-height:1.3; } .planta b { font-weight:inherit; color:${noEscuro}; }
.cota { position:absolute; display:flex; align-items:center; gap:${px(1.6)}; font-family:${MONO}; font-size:${px(2)}; letter-spacing:.1em; line-height:1; white-space:nowrap; opacity:.8; transform-origin:0 50%; } .cota i { flex:1; height:${px(0.25)}; background:${C}; position:relative; } .cota i::after { content:""; position:absolute; top:${px(-1)}; width:${px(0.25)}; height:${px(2.2)}; background:${C}; } .cota i:first-child::after { left:0; } .cota i:last-child::after { right:0; }
.fim { background:${C}; color:${E}; } .botao { position:relative; padding:.6em 1.3em; border-radius:2em; background:${P}; color:${sobre(P)}; font-weight:900; text-transform:uppercase; line-height:1.04; box-shadow:0 ${px(1)} 0 ${E}; }
.anel { position:absolute; left:50%; top:50%; width:${px(30)}; height:${px(30)}; margin:${px(-15)} 0 0 ${px(-15)}; border-radius:50%; border:${px(0.5)} solid ${P}; opacity:0; }
#trilho { position:absolute; left:${px(7)}; bottom:${px(5)}; width:${px(W - 14)}; height:${px(0.5)}; z-index:${N + 2}; mix-blend-mode:difference; background:rgba(255,255,255,.28); } #feito { position:absolute; left:0; top:0; height:100%; width:0; background:rgb(255,255,255); }`;
  const anima = `${telas.map((t, k) => `tl.set("#t${k}", {display:"block"}, ${t.em}); ${k ? `tl.fromTo("#t${k}", {clipPath:"${ABRE[k % 4]}"}, {clipPath:"inset(0 0 0 0)", duration:0.32, ease:"power3.inOut"}, ${t.em}); tl.set("#t${k - 1}", {display:"none"}, ${(t.em + 0.34).toFixed(2)});` : ""}
tl.to("#feito", {width:"${(((k + 1) / N) * 100).toFixed(1)}%", duration:${Math.max(0.3, t.ate - t.em).toFixed(2)}, ease:"none"}, ${t.em});`).join("\n")}
${feitas.map((f) => f.entra).join("\n")}
${Fim ? `tl.fromTo("#t${n} .botao", {scale:0.6, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(2)"}, ${(fecho + 0.2).toFixed(2)}); tl.fromTo("#t${n} .anel", {scale:0.5, opacity:0.9}, {scale:${deitado ? 3.2 : 2.6}, opacity:0, duration:0.9, ease:"power2.out", repeat:1}, ${(fecho + 0.3).toFixed(2)});` : ""}`;

  const estilo = `#fundo { position:absolute; inset:0; background:${C}; }
.ln { display:block; white-space:nowrap; }
${css}`;
  const html = moldura({ r, tema, duracao, estilo, corpo: `${gravacao(g, "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover")}<div id="fundo"></div>${corpo}`, animacao: anima });
  const instantes = telas.map((t) => +Math.min(t.ate - 0.05, t.em + 1.3).toFixed(2));
  return { html, duracao, instantes };
}

// O exemplo que vira a demonstração.
export const demo = { chamada: "Comente ROTEIRO", frases: [{ texto: "Comece por uma ideia só" }, { texto: "Abra pela dor de quem assiste" }, { texto: "Corte o que sobra" }, { texto: "Peça uma ação no final" }] };
// O exemplo de aperto: cinco frases no limite de letras, com palavras compridas. Se isto cabe, o dado de verdade cabe.
export const aperto = { chamada: "Comente INTERNACIONALIZA",
  frases: ["Responsabilização do fornecedor", "Sustentabilidade da cadeia local", "Internacionalização da marca", "Transformação digital planejada", "Acompanhamento dos resultados"].map((texto) => ({ texto })) };
