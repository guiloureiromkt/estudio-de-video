// Roteiro "cena": uma cena ilustrada em código, com a frase por cima. Não precisa de gravação.
// dados: { frases: [{texto, em?}], titulo, chamada, gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "mesa" | "estrada" | "noite" | "neon" | "apresentador" }
//   mesa:         uma pessoa no notebook e um celular grande acima dela, que ganha um bloco a cada frase; a frase numa pílula.
//   estrada:      uma van na estrada, o sol atrás, uma barra de progresso no topo e a frase em letra grande; a chamada numa placa.
//   noite:        céu de noite com estrelas e planetas, uma órbita que se completa a cada frase e o título numa etiqueta.
//   neon:         sol listrado, grade no chão correndo, título cromado e a frase em letra de máquina.
//   apresentador: um personagem do peito para cima que acena; a frase em cima e a chamada num botão para o qual ele aponta.
// O personagem é neutro e desenhado aqui, com as cores do tema: nenhuma imagem entra.
import { esc, gravacao, letra, moldura } from "../base.mjs";
import { encaixar, luz } from "./letra.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 2 a 8, até 40 letras cada. titulo (até 40 letras) e chamada (até 24): os do pedido, quando houver.
A última palavra de cada frase sai em cor: termine a frase na palavra que importa.
Sem narração, não preencha "em": cada frase fica 2,2 segundos na tela. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const CENAS = ["mesa", "estrada", "noite", "neon", "apresentador"];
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
const sorte = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };   // sempre os mesmos números: a cena não muda de uma montagem para outra

export function montar({ r, tema, pele, dados }) {
  const cena = pele.cena;
  if (!CENAS.includes(cena)) throw new Error(`o roteiro cena não conhece a cena "${cena}"`);
  if (!Array.isArray(dados.frases) || dados.frases.length < 2 || dados.frases.length > 8) throw new Error("o roteiro cena pede de 2 a 8 frases");
  dados.frases.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 40) throw new Error(`a frase ${k + 1} tem mais de 40 letras: "${f.texto}"`); });
  if (dados.titulo && String(dados.titulo).length > 40) throw new Error("o título tem mais de 40 letras");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");
  const fr = dados.frases.map((f) => String(f.texto).trim()), n = fr.length, titulo = dados.titulo ? String(dados.titulo).trim() : "", chamada = dados.chamada ? String(dados.chamada).trim() : "";

  // O tempo: a cena abre, cada frase fica na tela até a próxima, e a chamada fecha.
  const em = dados.frases.map((f, k) => typeof f.em === "number" ? f.em : +(0.8 + k * 2.2).toFixed(2));
  const duracao = g ? g.duracao : +(0.8 + n * 2.2 + (chamada ? 2.0 : 0.4)).toFixed(2);
  const fecho = chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.4 : 0.3) || t > fecho - 0.4) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,4 segundo, e a primeira entra depois de 0,3`); });
  const ate = em.map((t, k) => (k < n - 1 ? em[k + 1] : fecho));
  const telas = [...fr.map((_, k) => ({ em: em[k], ate: ate[k] })), ...(chamada ? [{ em: fecho, ate: duracao, fim: true }] : [])], N = telas.length;

  const P = tema.principal, S = tema.secundaria, C = tema.claro, E = tema.escuro;
  const sobre = (cor) => (luz(cor) > 0.45 ? E : C);   // a tinta que se lê em cima de uma cor
  const U = (v) => +(v * u).toFixed(1);
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;
  const ln = (o) => o.linhas.map((l) => `<span class="ln">${esc(l)}</span>`).join("");
  // A frase com a última palavra em destaque (ou a última linha inteira, quando pedido).
  const comDestaque = (o, linhaInteira) => o.linhas.map((l, i) => { const ultima = i === o.linhas.length - 1, p = l.split(" ");
    if (!ultima) return `<span class="ln">${esc(l)}</span>`;
    if (linhaInteira && o.linhas.length > 1) return `<span class="ln"><b>${esc(l)}</b></span>`;
    return p.length > 1 || o.linhas.length > 1 ? `<span class="ln">${esc(p.slice(0, -1).join(" "))} <b>${esc(p[p.length - 1])}</b></span>` : `<span class="ln"><b>${esc(l)}</b></span>`; }).join("");
  const mostra = (sel, t, modo = "flex") => `tl.set("${sel}", {display:"${modo}"}, ${t});`;
  const some = (sel, t) => `tl.set("${sel}", {display:"none"}, ${t});`;
  // As frases, uma por vez, numa zona: entra na hora dela e sai quando a próxima chega.
  const frases = (Z, medir, classe = "", linhaInteira = false) => fr.map((t, k) => { const o = medir(t);
    return `<div class="fz ${classe}" id="z${k}" style="${ret(Z)}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o, linhaInteira)}</div></div>`; }).join("\n");
  const trocaFrases = (de = `opacity:0, y:${U(2)}`) => fr.map((_, k) => `${mostra(`#z${k}`, em[k])} tl.fromTo("#z${k} .tx", {${de}}, {opacity:1, y:0, scale:1, duration:0.28, ease:"power3.out"}, ${em[k]}); ${k < n - 1 || chamada ? some(`#z${k}`, ate[k]) : ""}`).join("\n");
  // Um contador que troca de texto a cada tela (a porcentagem, o número da cena, o relógio da fita).
  const contador = (id, textos) => textos.map((t, j) => `<span id="${id}${j}">${esc(t)}</span>`).join("");
  const trocaContador = (id) => telas.map((t, j) => `${mostra(`#${id}${j}`, t.em, "inline")} ${j < N - 1 ? some(`#${id}${j}`, t.ate) : ""}`).join("\n");
  let corpo = "", css = "", anima = "";

  if (cena === "mesa") {
    const ah = deitado ? H * 0.72 : Math.min(H * 0.5, W * 0.78 * 1.3), aw = ah / 1.3, topo = deitado ? H * 0.1 : Math.max(titulo ? 17 : 10, (H - ah - 30) / 2 + 4), chao = topo + ah;
    const ax = deitado ? W * 0.09 : (W - aw) / 2;
    const Z = deitado ? { x: W * 0.46, y: H * 0.36, w: W * 0.48, h: H * 0.34 } : { x: 6, y: chao + 5, w: W - 12, h: Math.min(34, H - chao - 11) };
    const TZ = deitado ? { x: W * 0.46, y: H * 0.13, w: W * 0.48, h: H * 0.17 } : { x: 7, y: topo - 12, w: W - 14, h: 8.5 };
    const T = titulo ? encaixar(titulo, TZ.w, TZ.h, { max: 4.4, min: 2.4, entre: 1.1 }) : null;
    const medir = (t) => encaixar(t, Z.w * 0.84, Z.h * 0.7, { max: deitado ? 5.8 : 6.8, min: 2.6, entre: 1.12 });
    const Fim = chamada ? encaixar(chamada, Z.w * 0.82, Z.h * 0.7, { alta: true, max: 6.6, min: 2.6, entre: 1.08 }) : null;
    const CORES = [P, E, S, "rgb(150,150,150)"];
    const vaga = (k) => { const x = 28 + (k % 2) * 23.5, y = 15 + Math.floor(k / 2) * 14.5; return `<rect x="${x}" y="${y}" width="20.5" height="12" rx="1.5" fill="rgb(226,226,226)"/>`; };
    const bloco = (k) => { const x = 28 + (k % 2) * 23.5, y = 15 + Math.floor(k / 2) * 14.5;
      return `<g class="pc" id="q${k}"><rect x="${x}" y="${y}" width="20.5" height="12" rx="1.5" fill="${CORES[k % 4]}"/><rect x="${x + 2}" y="${y + 2.6}" width="${8 + (k * 3) % 7}" height="1.6" fill="${C}"/><rect x="${x + 2}" y="${y + 6.2}" width="${13 - (k * 2) % 5}" height="1.6" fill="${C}" opacity=".6"/></g>`; };
    corpo = `<div id="piso" style="top:${px(chao)};height:${px(H - chao)}"></div>
<svg id="arte" viewBox="0 0 100 130" style="left:${px(ax)};top:${px(topo)};width:${px(aw)};height:${px(ah)}" stroke-linecap="round" stroke-linejoin="round">
<path id="facho" d="M88 70 H98 L108 130 H78 Z" fill="${C}" opacity=".14"/><path d="M93 70 V130 M87 130 H99" stroke="${E}" stroke-width="1.4" fill="none"/><path d="M86 70 L89 58 H97 L100 70 Z" fill="${E}"/>
<rect x="1" y="22" width="15" height="19" fill="${C}" stroke="${E}" stroke-width="1.4"/><circle cx="8.5" cy="29" r="3" fill="${P}"/><path d="M3.5 39 L8.5 32.5 L13.5 39 Z" fill="${E}"/>
<rect x="22" y="2" width="56" height="74" rx="7" fill="${C}" stroke="${E}" stroke-width="3"/><rect x="42" y="7" width="16" height="2.2" rx="1.1" fill="${E}"/>
${Array.from({ length: 8 }, (_, k) => vaga(k)).join("")}${fr.map((_, k) => bloco(k)).join("")}
<g id="certo" opacity="0"><rect x="26.5" y="12.5" width="47" height="60" rx="3" fill="${P}"/><path d="M38 43 L47 52 L63 33" fill="none" stroke="${sobre(P)}" stroke-width="5" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/></g>
<path d="M30 130 V110 C30 100 38 98 50 98 C62 98 70 100 70 110 V130 Z" fill="${C}" stroke="${E}" stroke-width="1.4"/>
<g id="cuca"><circle cx="50" cy="88" r="9.5" fill="${C}" stroke="${E}" stroke-width="1.4"/><circle cx="50" cy="75" r="4.2" fill="${E}"/>
<path d="M40.4 87 C40 77.5 46 76.5 50 76.5 C54 76.5 60 77.5 59.6 87 C57 82 53 81 50 81 C47 81 43 82 40.4 87 Z" fill="${E}"/>
<circle cx="46" cy="89" r="2.8" fill="none" stroke="${E}" stroke-width="1"/><circle cx="54" cy="89" r="2.8" fill="none" stroke="${E}" stroke-width="1"/><path d="M48.8 89 H51.2 M47.2 94 Q50 96 52.8 94" fill="none" stroke="${E}" stroke-width="1"/></g>
<rect x="35" y="108" width="30" height="20" rx="2" fill="${E}"/><circle cx="50" cy="118" r="3" fill="${P}"/><rect x="31" y="128" width="38" height="2" fill="${E}"/>
<rect x="10" y="121" width="8" height="9" rx="1.5" fill="${C}"/><path d="M18 123.5 h2.6 v4 h-2.6" fill="none" stroke="${C}" stroke-width="1.4"/><path id="vapor" d="M14 118 q-2 -3 0 -5 q2 -3 0 -6" fill="none" stroke="${C}" stroke-width="1"/>
<rect x="74" y="122" width="9" height="8" fill="${E}"/><ellipse cx="78.5" cy="114" rx="2.6" ry="8" fill="${E}"/><ellipse cx="78.5" cy="115" rx="2.4" ry="7.5" fill="${E}" transform="rotate(-30 78.5 122)"/><ellipse cx="78.5" cy="115" rx="2.4" ry="7.5" fill="${E}" transform="rotate(30 78.5 122)"/>
</svg>
${T ? `<div id="tit" style="${ret(TZ)}"><div data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div></div>` : ""}
${frases(Z, medir, "pilula")}
${Fim ? `<div class="fz pilula fim" id="zc" style="${ret(Z)}"><div class="tx" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}`;
    css = `#fundo { background:${P}; } #piso { position:absolute; left:0; width:100%; background:${E}; }
#arte { position:absolute; overflow:visible; }
#tit { position:absolute; display:flex; align-items:flex-end; justify-content:${deitado ? "flex-start" : "center"}; text-align:${deitado ? "left" : "center"}; color:${sobre(P)}; font-weight:700; line-height:1.1; }
.fz { position:absolute; display:none; align-items:${deitado ? "center" : "flex-start"}; justify-content:${deitado ? "flex-start" : "center"}; }
.pilula .tx { padding:.5em 1.1em; border-radius:1.5em; background:${C}; color:${E}; font-weight:800; line-height:1.12; text-align:center; box-shadow:0 .12em 0 rgba(0,0,0,.35); } .pilula .tx b { font-weight:inherit; color:${P}; }
.pilula.fim .tx { color:${P}; font-weight:900; text-transform:uppercase; line-height:1.08; outline:.14em solid ${E}; }`;
    anima = `tl.fromTo("#facho", {opacity:0.08}, {opacity:0.2, duration:1.6, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 1.6))}}, 0);
tl.fromTo("#vapor", {opacity:0.2, y:1}, {opacity:1, y:-1, duration:0.9, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 0.9))}}, 0);
tl.set(".pc", {scale:0, transformOrigin:"50% 50%"}, 0);
${fr.map((_, k) => `tl.to("#q${k}", {scale:1, duration:0.3, ease:"back.out(2)"}, ${em[k]}); tl.to("#cuca", {y:1.2, duration:0.14, ease:"power1.inOut", yoyo:true, repeat:1}, ${em[k]});`).join("\n")}
${T ? `tl.fromTo("#tit", {opacity:0, y:${-U(2)}}, {opacity:1, y:0, duration:0.3, ease:"power3.out"}, 0.2);` : ""}
${trocaFrases(`opacity:0, scale:0.8`)}
${Fim ? `${mostra("#zc", fecho)} tl.fromTo("#zc .tx", {scale:0.6, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(2)"}, ${fecho}); tl.to("#certo", {opacity:1, duration:0.2}, ${fecho}); tl.to("#certo path", {strokeDashoffset:0, duration:0.4, ease:"power2.out"}, ${(fecho + 0.15).toFixed(2)});` : ""}`;
  } else if (cena === "estrada") {
    const bb = H * 0.15, rd = H * 0.13, rt = H - bb - rd;
    const vw = Math.min(W * 0.5, H * 0.52), vh = vw * 70 / 120, vx = deitado ? W * 0.14 : (W - vw) / 2 - W * 0.05, vy = rt + rd * 0.72 - vh;
    const sd = deitado ? H * 0.3 : W * 0.44, sx = deitado ? W * 0.68 : W * 0.34;
    const Z = { x: 7, y: 17, w: deitado ? W * 0.62 : W - 14, h: Math.min(deitado ? H * 0.3 : 56, vy - 6 - 17) };
    const medir = (t) => encaixar(t, Z.w, Z.h, { alta: true, max: 12, min: 3, entre: 0.98, espaco: -0.02 });
    const bw = Math.min(Z.w, 74), bh = Math.min(Z.h, 24), Fim = chamada ? encaixar(chamada, bw - 9, bh - 7, { alta: true, max: 7.4, min: 2.6, entre: 1.04 }) : null;
    const T = titulo ? encaixar(titulo, W - 14 - 14, 3, { alta: true, max: 2.2, min: 1.5, espaco: 0.12 }) : null;
    const pct = telas.map((_, j) => `${Math.round(((j + 1) / N) * 100)}%`);
    corpo = `<div id="sol" style="left:${px(sx - sd / 2)};top:${px(rt - sd * 0.78)};width:${px(sd)};height:${px(sd)}"></div>
<div id="nuvens" style="top:${px(rt - 8.4)}"></div><div id="mureta" style="top:${px(rt - 3.4)}"></div>
${[0, 1, 2].map((i) => `<div class="arv" id="a${i}" style="left:${px(W * (0.5 + i * 0.55))};top:${px(rt - 3.4 - 14)}"><i></i><b></b></div>`).join("")}
<div id="pista" style="top:${px(rt)};height:${px(rd)}"><div id="faixas"></div></div>
<div id="beira" style="height:${px(bb)}"></div>
${Fim ? `<div id="placa" style="left:${px(Z.x)};top:${px(Z.y)};width:${px(bw)}"><div id="tabua" style="height:${px(bh)}"><span data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</span></div><i style="left:20%;height:${px(rt - Z.y - bh)}"></i><i style="left:78%;height:${px(rt - Z.y - bh)}"></i></div>` : ""}
<svg id="van" viewBox="0 0 120 70" style="left:${px(vx)};top:${px(vy)};width:${px(vw)};height:${px(vh)}" stroke="${E}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
<rect x="32" y="6" width="34" height="8" rx="2" fill="${C}"/><rect x="4" y="13" width="112" height="42" rx="13" fill="${P}"/>
${[0, 1, 2, 3].map((i) => `<rect x="${13 + i * 24.5}" y="20" width="19" height="14" rx="3.5" fill="${C}"/>`).join("")}
<rect x="5.2" y="40" width="109.6" height="5" fill="${C}" stroke="none"/><rect x="108" y="44" width="7" height="5" rx="1.5" fill="${C}"/>
<g class="roda"><circle cx="30" cy="57" r="10" fill="${E}"/><circle cx="30" cy="57" r="4" fill="${C}" stroke="none"/><path d="M30 50 V64 M23 57 H37" stroke="${C}" stroke-width="1.4"/></g>
<g class="roda"><circle cx="90" cy="57" r="10" fill="${E}"/><circle cx="90" cy="57" r="4" fill="${C}" stroke="none"/><path d="M90 50 V64 M83 57 H97" stroke="${C}" stroke-width="1.4"/></g></svg>
<div id="cima"><span id="rot">${T ? `<span data-conferir="titulo" style="font-size:${px(T.tam)}">${esc(T.linhas.join(" "))}</span>` : ""}</span><span id="pct" data-conferir="progresso">${contador("p", pct)}</span></div>
<div id="trilho"><i id="feito"></i><b id="marca"></b><u></u></div>
${frases(Z, medir, "grande", true)}`;
    css = `#fundo { background:${C}; }
#sol { position:absolute; border-radius:50%; background:${S}; }
#nuvens { position:absolute; left:0; width:100%; height:${px(5.4)}; background:radial-gradient(circle at 50% 100%, rgb(222,222,222) 0 68%, transparent 70%) 0 0 / ${px(9)} 100% repeat-x; }
#mureta { position:absolute; left:0; width:100%; height:${px(3.4)}; background:${P}; border-top:${px(0.5)} solid ${E}; }
.arv { position:absolute; width:${px(7)}; height:${px(14)}; } .arv i { position:absolute; left:50%; bottom:0; width:${px(0.9)}; height:${px(9)}; margin-left:${px(-0.45)}; background:${E}; } .arv b { position:absolute; left:0; top:0; width:${px(7)}; height:${px(7)}; border-radius:50%; background:${E}; }
#pista { position:absolute; left:0; width:100%; background:${E}; overflow:hidden; }
#faixas { position:absolute; left:0; top:80%; width:100%; height:${px(0.7)}; background:repeating-linear-gradient(90deg, ${C} 0 ${px(8)}, transparent ${px(8)} ${px(14)}); }
#beira { position:absolute; left:0; bottom:0; width:100%; background:${P}; border-top:${px(0.6)} solid ${E}; background-image:linear-gradient(${E}, ${E}), repeating-linear-gradient(90deg, ${E} 0 ${px(0.7)}, transparent ${px(0.7)} ${px(13)}); background-size:100% ${px(0.5)}, 100% 34%; background-position:0 38%, 0 28%; background-repeat:no-repeat, repeat-x; }
#van { position:absolute; overflow:visible; }
#placa { position:absolute; display:none; } #tabua { display:flex; align-items:center; justify-content:center; text-align:center; background:${P}; color:${sobre(P)}; border-radius:${px(1.4)}; outline:${px(0.5)} solid ${sobre(P)}; outline-offset:${px(-1.5)}; font-weight:900; text-transform:uppercase; line-height:1.04; box-shadow:0 0 0 ${px(0.4)} ${E}; }
#placa i { position:absolute; top:100%; width:${px(1.2)}; background:rgb(120,120,120); }
#cima { position:absolute; left:${px(7)}; top:${px(6)}; width:${px(W - 14)}; display:flex; justify-content:space-between; align-items:center; color:${E}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; font-size:${px(2.2)}; line-height:1.2; white-space:nowrap; } #pct span { display:none; }
#trilho { position:absolute; left:${px(7)}; top:${px(11.2)}; width:${px(W - 14)}; height:${px(2)}; } #trilho::before { content:""; position:absolute; left:0; right:0; top:50%; border-top:${px(0.3)} dotted ${E}; }
#feito { position:absolute; left:0; top:50%; height:${px(0.5)}; margin-top:${px(-0.1)}; width:0; background:${P}; } #marca { position:absolute; left:0; top:0; width:${px(3.6)}; height:${px(2)}; margin-left:${px(-1.8)}; border-radius:${px(0.7)}; background:${P}; outline:${px(0.3)} solid ${E}; }
#trilho u { position:absolute; right:${px(-0.9)}; top:50%; width:${px(1.8)}; height:${px(1.8)}; margin-top:${px(-0.9)}; border-radius:50%; border:${px(0.3)} solid ${E}; background:${C}; }
.fz { position:absolute; display:none; align-items:flex-start; justify-content:flex-start; }
.grande .tx { color:${E}; font-weight:900; text-transform:uppercase; line-height:.98; letter-spacing:-.02em; } .grande .tx b { font-weight:inherit; color:${P}; }`;
    anima = `tl.to("#van", {y:${-U(0.7)}, duration:0.22, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.floor(duracao / 0.22) - 1)}}, 0);
tl.to(".roda", {rotation:${Math.round(duracao * 300)}, transformOrigin:"50% 50%", duration:${duracao}, ease:"none"}, 0);
tl.fromTo("#faixas", {x:0}, {x:${-U(14)}, duration:0.35, ease:"none", repeat:${Math.ceil(duracao / 0.35)}}, 0);
${[0, 1, 2].map((i) => `tl.to("#a${i}", {x:${-U(W * 1.5)}, duration:${duracao}, ease:"none"}, 0);`).join("\n")}
tl.fromTo("#sol", {y:${U(6)}}, {y:0, duration:${duracao}, ease:"none"}, 0);
${telas.map((t, j) => `tl.to("#marca", {left:"${(((j + 1) / N) * 100).toFixed(1)}%", duration:0.6, ease:"power2.inOut"}, ${t.em}); tl.to("#feito", {width:"${(((j + 1) / N) * 100).toFixed(1)}%", duration:0.6, ease:"power2.inOut"}, ${t.em});`).join("\n")}
${trocaContador("p")}
${trocaFrases(`opacity:0, x:${-U(4)}`)}
${Fim ? `${mostra("#placa", fecho, "block")} tl.fromTo("#placa", {y:${U(12)}, opacity:0}, {y:0, opacity:1, duration:0.35, ease:"back.out(1.6)"}, ${fecho});` : ""}`;
  } else if (cena === "noite") {
    const R = deitado ? H * 0.3 : Math.min(W * 0.3, H * 0.19), cx = deitado ? W * 0.28 : W / 2, cy = deitado ? H * 0.55 : Math.max(R + 25, H * 0.4);
    const Z = deitado ? { x: W * 0.52, y: H * 0.3, w: W * 0.42, h: H * 0.4 } : { x: 8, y: cy + R + 7, w: W - 16, h: Math.min(30, H - cy - R - 15) };
    const TZ = { x: 7, y: 7, w: deitado ? W * 0.5 : W * 0.74, h: 11.5 };
    const T = titulo ? encaixar(titulo, TZ.w - 6, TZ.h - 3.4, { alta: true, max: 4.6, min: 2.2, entre: 1.05 }) : null;
    const medir = (t) => encaixar(t, Z.w, Z.h, { max: 6.6, min: 2.8, entre: 1.14 });
    const Fim = chamada ? encaixar(chamada, Z.w - 10, Math.min(Z.h, 22) - 6, { alta: true, max: 6.4, min: 2.6, entre: 1.06 }) : null;
    const estrelas = Array.from({ length: 54 }, (_, i) => `<circle${i % 6 === 0 ? ' class="pisca"' : ""} cx="${(sorte(i) * W).toFixed(1)}" cy="${(sorte(i + 80) * H).toFixed(1)}" r="${(0.16 + sorte(i + 160) * 0.34).toFixed(2)}" fill="${C}" opacity="${(0.35 + sorte(i + 240) * 0.6).toFixed(2)}"/>`).join("");
    const s = R / 30, py = deitado ? 15 : 27;
    corpo = `<div id="brilho"></div>
<svg id="espaco" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" fill="none" stroke-linecap="round">${estrelas}
<circle cx="${(W - 5).toFixed(1)}" cy="${(H - 20).toFixed(1)}" r="17" fill="${P}" opacity=".28"/><ellipse cx="${(W - 5).toFixed(1)}" cy="${(H - 20).toFixed(1)}" rx="28" ry="5" stroke="${P}" stroke-width=".5" opacity=".7" transform="rotate(-16 ${(W - 5).toFixed(1)} ${(H - 20).toFixed(1)})"/>
<g id="planeta"><circle cx="${(W - 14).toFixed(1)}" cy="${py}" r="4.2" fill="${S}"/><ellipse cx="${(W - 14).toFixed(1)}" cy="${py}" rx="7.6" ry="1.7" stroke="${C}" stroke-width=".5" transform="rotate(-20 ${(W - 14).toFixed(1)} ${py})"/></g>
<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${R.toFixed(2)}" stroke="rgb(255,255,255)" stroke-width=".5" opacity=".16"/>
<circle class="arco" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${R.toFixed(2)}" stroke="${P}" stroke-width="2" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000" transform="rotate(-90 ${cx.toFixed(2)} ${cy.toFixed(2)})"/>
<circle class="arco" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${R.toFixed(2)}" stroke="${C}" stroke-width=".4" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000" transform="rotate(-90 ${cx.toFixed(2)} ${cy.toFixed(2)})"/>
<g id="cometa"><path d="M ${cx.toFixed(2)} ${(cy - R).toFixed(2)} q -5 -0.2 -9 2" stroke="${S}" stroke-width="1.3" opacity=".6"/><circle cx="${cx.toFixed(2)}" cy="${(cy - R).toFixed(2)}" r="2.1" fill="${S}"/></g>
<g transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${s.toFixed(3)})"><ellipse cx="0" cy="15.5" rx="12" ry="2.6" fill="${P}"/><g id="viajante"><rect x="-4.6" y="9" width="3.8" height="5.4" rx="1.4" fill="${C}"/><rect x="0.8" y="9" width="3.8" height="5.4" rx="1.4" fill="${C}"/>
<rect x="-5.4" y="-1" width="10.8" height="12" rx="3.4" fill="${C}"/><rect x="5" y="-2" width="3.2" height="8.6" rx="1.6" fill="${C}" transform="rotate(-140 6.2 0.6)"/><rect x="-8.2" y="0" width="3.2" height="8.6" rx="1.6" fill="${C}"/>
<circle cx="0" cy="-8" r="7.8" fill="${C}"/><rect x="-5.2" y="-11.4" width="10.4" height="6.8" rx="3.2" fill="${E}"/><rect x="-3.4" y="-10" width="3.2" height="1.2" rx=".6" fill="${P}"/><rect x="-2" y="3" width="4" height="2.4" rx=".8" fill="${S}"/></g></g>
</svg>
${T ? `<div id="tit" style="left:${px(TZ.x)};top:${px(TZ.y)}"><div data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div></div>` : ""}
${frases(Z, medir, "luz")}
${Fim ? `<div class="fz luz" id="zc" style="${ret(Z)}"><div class="botao" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}`;
    css = `#fundo { background:${E}; } #brilho { position:absolute; inset:0; background:radial-gradient(ellipse at ${((cx / W) * 100).toFixed(0)}% ${((cy / H) * 100).toFixed(0)}%, ${P} 0%, transparent 72%); opacity:.42; }
#espaco { position:absolute; inset:0; width:100%; height:100%; }
#tit { position:absolute; padding:${px(1.5)} ${px(2.6)}; border-radius:${px(1.6)}; background:${P}; color:${sobre(P)}; font-weight:900; text-transform:uppercase; line-height:1.05; rotate:-4deg; transform-origin:0 50%; box-shadow:${px(0.4)} ${px(0.6)} 0 rgba(0,0,0,.45); }
.fz { position:absolute; display:none; align-items:${deitado ? "center" : "flex-start"}; justify-content:center; text-align:center; }
.luz .tx { color:${C}; font-weight:800; line-height:1.14; text-shadow:0 .08em .5em ${E}; } .luz .tx b { font-weight:inherit; color:${luz(S) > 0.16 ? S : C}; }
.botao { padding:.55em 1.2em; border-radius:2em; background:${S}; color:${sobre(S)}; font-weight:900; text-transform:uppercase; line-height:1.06; }`;
    anima = `tl.fromTo(".pisca", {opacity:0.15}, {opacity:1, duration:0.7, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 0.7))}, stagger:0.13}, 0);
tl.to("#viajante", {y:-1.6, duration:1.1, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 1.1))}}, 0);
tl.to("#planeta", {y:1.5, duration:1.7, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 1.7))}}, 0);
${T ? `tl.fromTo("#tit", {scale:0, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(1.8)"}, 0.2);` : ""}
${telas.map((t, j) => `tl.to(".arco", {strokeDashoffset:${Math.round(1000 * (1 - (j + 1) / N))}, duration:0.9, ease:"power2.inOut"}, ${t.em}); tl.to("#cometa", {rotation:${Math.round(((j + 1) / N) * 360)}, svgOrigin:"${cx.toFixed(2)} ${cy.toFixed(2)}", duration:0.9, ease:"power2.inOut"}, ${t.em});`).join("\n")}
${trocaFrases()}
${Fim ? `${mostra("#zc", fecho)} tl.fromTo("#zc .botao", {scale:0.5, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(2)"}, ${fecho});` : ""}`;
  } else if (cena === "neon") {
    const hz = deitado ? H * 0.56 : H * 0.52, D = Math.min(W * 0.56, hz * 0.5), cw = Math.min(W * 0.34, (H - hz) * 0.62), cy = hz + (H - hz) * 0.09;
    const TZ = { x: 7, y: 11.5, w: W - 14, h: hz - D * 0.82 - 15.5 }, LZ = { x: 7, y: hz + (H - hz) * 0.58, w: W - 14, h: (H - hz) * 0.3 };
    const cromo = (t) => encaixar(t, TZ.w * 0.94, TZ.h, { alta: true, max: 13, min: 3, entre: 1.02, espaco: 0.04, fator: 1.06 });
    const T = titulo ? cromo(titulo) : null, Fim = chamada ? cromo(chamada) : null;
    const medir = (t) => encaixarMono(t, LZ.w, LZ.h, { max: 4.8, min: 2.2 });
    const serra = Array.from({ length: 15 }, (_, i) => `${((i / 14) * 100).toFixed(1)},${(i % 2 ? 0.6 + sorte(i) * 3 : 4.6 + sorte(i) * 1.2).toFixed(1)}`).join(" ");
    const relogio = telas.map((_, j) => `SP 0:00:${String(j + 1).padStart(2, "0")}`);
    corpo = `<div id="alto" style="height:${px(hz)}"><div id="brilho"></div>${Array.from({ length: 22 }, (_, i) => `<i class="ponto" style="left:${(sorte(i) * 100).toFixed(1)}%;top:${(sorte(i + 50) * 62).toFixed(1)}%;opacity:${(0.3 + sorte(i + 90) * 0.6).toFixed(2)}"></i>`).join("")}
<div id="sol" style="left:${px(W / 2 - D / 2)};top:${px(hz - D * 0.82)};width:${px(D)};height:${px(D)}"></div>
<svg id="serra" viewBox="0 0 100 6" preserveAspectRatio="none" style="height:${px(6)}"><polygon points="0,6 ${serra} 100,6" fill="${E}" stroke="${P}" stroke-width=".25" vector-effect="non-scaling-stroke"/></svg></div>
<div id="chao" style="top:${px(hz)};height:${px(H - hz)}"><div id="grade"></div></div><div id="nevoa" style="top:${px(hz)};height:${px((H - hz) * 0.22)}"></div><div id="perto" style="height:${px((H - hz) * 0.66)}"></div><div id="risca" style="top:${px(hz - 0.2)}"></div>
<svg id="carro" viewBox="0 0 100 50" style="left:${px((W - cw) / 2)};top:${px(cy)};width:${px(cw)};height:${px(cw / 2)}" stroke-linejoin="round">
<path d="M26 22 L32 10 Q33 8 36 8 L64 8 Q67 8 68 10 L74 22 Z" fill="${E}" stroke="${P}" stroke-width="1"/><path d="M34 20 L37.5 11.5 H62.5 L66 20 Z" fill="${P}" opacity=".35"/>
<path d="M8 44 L12 26 Q14 22 20 22 L80 22 Q86 22 88 26 L92 44 Z" fill="${E}" stroke="${P}" stroke-width="1"/>
<rect x="14" y="28" width="72" height="5" rx="2" fill="${S}"/><rect x="42" y="36.5" width="16" height="4.4" fill="rgb(205,205,205)"/><rect x="11" y="44" width="15" height="6" rx="1.5" fill="rgb(18,18,18)"/><rect x="74" y="44" width="15" height="6" rx="1.5" fill="rgb(18,18,18)"/></svg>
<div id="fita"><span>PLAY</span><i></i></div><div id="hora" data-conferir="relógio">${contador("h", relogio)}</div>
${T ? `<div class="cromo" id="tit" style="${ret(TZ)}"><div data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div></div>` : ""}
${Fim ? `<div class="cromo" id="zc" style="${ret(TZ)};display:none"><div data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}
${frases(LZ, medir, "maquina")}`;
    css = `#fundo { background:${E}; }
#alto { position:absolute; left:0; top:0; width:100%; overflow:hidden; } #brilho { position:absolute; inset:0; background:linear-gradient(to bottom, transparent 20%, ${P} 135%); opacity:.6; }
.ponto { position:absolute; width:${px(0.4)}; height:${px(0.4)}; border-radius:50%; background:${C}; }
#sol { position:absolute; border-radius:50%; overflow:hidden; background:linear-gradient(to bottom, ${S} 0%, ${P} 100%); box-shadow:0 0 ${px(8)} ${px(1)} ${P}; }
#sol::after { content:""; position:absolute; left:0; right:0; bottom:0; height:64%; background:repeating-linear-gradient(to bottom, transparent 0 ${px(D * 0.066)}, ${E} ${px(D * 0.066)} ${px(D * 0.1)}); }
#serra { position:absolute; left:0; bottom:0; width:100%; display:block; }
#chao { position:absolute; left:0; width:100%; overflow:hidden; background:${E}; perspective:${px(36)}; perspective-origin:50% 0; }
#grade { position:absolute; left:-100%; top:0; width:300%; height:420%; transform-origin:50% 0; transform:rotateX(76deg); background-image:linear-gradient(${P} ${px(0.34)}, transparent ${px(0.34)}), linear-gradient(90deg, ${P} ${px(0.34)}, transparent ${px(0.34)}); background-size:${px(10)} ${px(10)}; background-position:50% 0px; }
#nevoa { position:absolute; left:0; width:100%; background:linear-gradient(to bottom, ${E}, transparent); }
#perto { position:absolute; left:0; bottom:0; width:100%; background:linear-gradient(to top, ${E} 34%, transparent); }
#risca { position:absolute; left:0; width:100%; height:${px(0.4)}; background:${S}; box-shadow:0 0 ${px(2.4)} ${px(0.5)} ${P}; }
#carro { position:absolute; overflow:visible; filter:drop-shadow(0 0 ${px(1.2)} ${S}); }
#fita { position:absolute; left:${px(7)}; top:${px(5.6)}; display:flex; align-items:center; gap:${px(1)}; color:${C}; font-family:${MONO}; font-weight:700; font-size:${px(2.4)}; letter-spacing:.12em; line-height:1; } #fita i { width:0; height:0; border-left:${px(1.8)} solid ${C}; border-top:${px(1.1)} solid transparent; border-bottom:${px(1.1)} solid transparent; }
#hora { position:absolute; right:${px(7)}; bottom:${px(5)}; color:${C}; opacity:.8; font-family:${MONO}; font-size:${px(2.2)}; letter-spacing:.1em; line-height:1; white-space:nowrap; } #hora span { display:none; }
.cromo { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; font-weight:900; font-style:italic; text-transform:uppercase; line-height:1.02; letter-spacing:.04em; filter:drop-shadow(0 0 .14em ${P}); }
.cromo .ln { padding:0 .12em; background:linear-gradient(to bottom, ${C} 12%, ${P} 50%, ${E} 55%, ${S} 92%); -webkit-background-clip:text; background-clip:text; color:transparent; -webkit-text-stroke:.014em ${C}; }
.fz { position:absolute; display:none; align-items:flex-start; justify-content:center; text-align:center; }
.maquina .tx { color:${C}; font-family:${MONO}; font-weight:600; line-height:1.3; text-shadow:0 0 .5em ${E}, 0 0 .2em ${E}; } .maquina .tx b { font-weight:inherit; color:${luz(S) > 0.16 ? S : C}; }`;
    anima = `tl.fromTo("#grade", {backgroundPosition:"50% 0px"}, {backgroundPosition:"50% ${U(10)}px", duration:0.5, ease:"none", repeat:${Math.ceil(duracao / 0.5)}}, 0);
tl.to("#carro", {x:${U(1.2)}, duration:1.3, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 1.3))}}, 0);
tl.fromTo("#sol", {y:${U(5)}}, {y:0, duration:1.2, ease:"power2.out"}, 0);
${T ? `tl.fromTo("#tit", {opacity:0, scale:1.2}, {opacity:1, scale:1, duration:0.35, ease:"power3.out"}, 0.25);` : ""}
${trocaContador("h")}
${trocaFrases(`opacity:0`)}
${Fim ? `${T ? some("#tit", fecho) : ""} ${mostra("#zc", fecho)} tl.fromTo("#zc", {opacity:0, scale:1.25}, {opacity:1, scale:1, duration:0.3, ease:"power3.out"}, ${fecho});` : ""}`;
  } else {
    const cs = deitado ? H * 0.68 : Math.min(W * 0.9, H * 0.48), x0 = deitado ? W * 0.72 - cs / 2 : (W - cs) / 2, y0 = H - cs;
    const Z = deitado ? { x: 9, y: 16, w: W * 0.5, h: H - 16 - 14 } : { x: 8, y: 15, w: W - 16, h: y0 - 15 - 7 };
    const fh = Math.min(Z.h * 0.6, 44), medir = (t) => encaixar(t, Z.w, fh, { max: deitado ? 8.6 : 10, min: 3, entre: 1.12 });
    const BZ = { x: Z.x, y: Z.y + Z.h * 0.5, w: Z.w, h: Z.h * 0.5 }, Fim = chamada ? encaixar(chamada, BZ.w - 12, Math.min(BZ.h, 20) - 6, { max: 6.4, min: 2.6, entre: 1.08 }) : null;
    const rot = telas.map((_, j) => `${String(j + 1).padStart(2, "0")}${titulo ? ` // ${titulo}` : ""}`);
    const traco = `stroke="${E}" stroke-width="2"`;
    const braco = (id, extra = "") => `<g id="${id}"><rect x="81" y="46" width="10" height="50" rx="5" fill="${P}" ${traco}/>${extra}<circle cx="86" cy="42" r="7.6" fill="${C}" ${traco}/></g>`;
    corpo = `<div id="cima" data-conferir="rótulo">${contador("c", rot)}</div>
${frases({ ...Z, h: fh }, medir, "fala")}
${Fim ? `<div class="fz" id="zc" style="${ret(BZ)}"><div class="botao" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}
<svg id="gente" viewBox="0 0 100 100" style="left:${px(x0)};top:${px(y0)};width:${px(cs)};height:${px(cs)}" stroke-linecap="round" stroke-linejoin="round">
${braco("aceno")}${braco("aponta", `<rect x="83.8" y="24" width="4.6" height="14" rx="2.3" fill="${C}" ${traco}/>`)}
<path d="M10 102 C10 76 30 68 50 68 C70 68 90 76 90 102 Z" fill="${P}" ${traco}/><path d="M41 68 L50 80 L59 68" fill="${C}" ${traco}/>
<g id="cuca"><rect x="43" y="52" width="14" height="18" fill="${C}" ${traco}/><circle cx="29.5" cy="40" r="4" fill="${C}" ${traco}/><circle cx="70.5" cy="40" r="4" fill="${C}" ${traco}/>
<rect x="30" y="14" width="40" height="46" rx="18" fill="${C}" ${traco}/>
<path id="topete" d="M29 34 C25 12 44 6 54 8 C68 8 75 20 71 35 C67 25 57 21 47 23 C39 23 33 27 29 34 Z" fill="${E}"/>
<circle cx="41" cy="39" r="6.4" fill="none" ${traco}/><circle cx="59" cy="39" r="6.4" fill="none" ${traco}/><path d="M47.4 39 H52.6 M36 30 H45 M55 30 H64" fill="none" ${traco}/>
<circle cx="41" cy="39.5" r="1.4" fill="${E}"/><circle cx="59" cy="39.5" r="1.4" fill="${E}"/><path d="M43 50 Q50 55.5 57 50" fill="none" ${traco}/></g></svg>`;
    css = `#fundo { background:${C}; } #root { color:${E}; }
#cima { position:absolute; left:${px(Z.x)}; top:${px(7)}; font-family:${MONO}; font-size:${px(2.1)}; font-weight:600; letter-spacing:.1em; text-transform:uppercase; line-height:1.2; white-space:nowrap; opacity:.62; } #cima span { display:none; }
#gente { position:absolute; overflow:visible; } #aponta { display:none; }
.fz { position:absolute; display:none; align-items:flex-start; justify-content:flex-start; }
.fala .tx { font-weight:600; line-height:1.12; } .fala .tx b { font-family:${letra(tema, true)}; font-style:italic; font-weight:500; color:${P}; }
.botao { padding:.6em 1.5em; border-radius:2em; background:${P}; color:${sobre(P)}; font-weight:700; line-height:1.08; text-align:center; }`;
    anima = `tl.fromTo("#aceno", {rotation:-10, svgOrigin:"86 92"}, {rotation:14, svgOrigin:"86 92", duration:0.32, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 0.32))}}, 0);
tl.to("#cuca", {rotation:2.4, svgOrigin:"50 62", duration:0.9, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 0.9))}}, 0);
tl.fromTo("#gente", {y:${U(cs * 0.5)}}, {y:0, duration:0.45, ease:"back.out(1.4)"}, 0);
${trocaContador("c")}
${trocaFrases(`opacity:0, y:${U(1.6)}`)}
${Fim ? `tl.set("#fundo", {backgroundColor:"${E}"}, ${fecho}); tl.set("#root", {color:"${C}"}, ${fecho}); tl.set("#aceno", {display:"none"}, ${fecho}); tl.set("#topete", {attr:{stroke:"${C}", "stroke-width":1.6}}, ${fecho}); tl.set("#aponta", {display:"inline"}, ${fecho});
tl.fromTo("#aponta", {rotation:30, svgOrigin:"86 92"}, {rotation:-4, svgOrigin:"86 92", duration:0.35, ease:"back.out(1.8)"}, ${fecho});
${mostra("#zc", fecho)} tl.fromTo("#zc .botao", {scale:0.6, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(2)"}, ${(fecho + 0.1).toFixed(2)});` : ""}`;
  }

  const estilo = `#fundo { position:absolute; inset:0; }
.ln { display:block; white-space:nowrap; }
${css}`;
  const html = moldura({ r, tema, duracao, estilo, corpo: `${gravacao(g, "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover")}<div id="fundo"></div>${corpo}`, animacao: anima });
  const instantes = telas.map((t) => +Math.min(t.ate - 0.05, t.em + 1.3).toFixed(2));
  return { html, duracao, instantes };
}

// O exemplo que vira a demonstração.
export const demo = { titulo: "Antes de publicar", chamada: "Comente ROTEIRO", frases: [{ texto: "Comece por uma ideia só" }, { texto: "Abra pela dor de quem assiste" }, { texto: "Peça uma ação no final" }] };
// O exemplo de aperto: oito frases no limite de letras, com palavras compridas. Se isto cabe, o dado de verdade cabe.
export const aperto = { titulo: "Responsabilização do fornecedor nacional", chamada: "Comente INTERNACIONALIZA",
  frases: ["Responsabilização do fornecedor nacional", "Internacionalização da marca brasileira", "Sustentabilidade de toda a cadeia local", "Desenvolvimento profissional constante",
    "Acompanhamento semanal dos resultados", "Compartilhamento responsável dos dados", "Reposicionamento completo da empresa", "Transformação digital bem planejada"].map((texto) => ({ texto })) };
