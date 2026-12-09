// Roteiro "bloco": desenho feito de quadradinhos (pixel) e de cubos, com a frase por cima. Não precisa de gravação.
// dados: { frases: [{texto, em?}], titulo, chamada, gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "joguinho" | "foto" | "icones" | "cidade" }
//   joguinho: céu, chão de tijolo e um boneco que pula num bloco a cada frase; a frase numa caixa de diálogo de jogo.
//   foto:     telas que se alternam, uma escura com um ícone em pixel e uma clara com um celular; a chamada fecha com a última palavra circulada.
//   icones:   um ícone grande em pixel, o fundo trocando de cor e a frase digitada letra a letra; a chamada fecha num clarão.
//   cidade:   uma cidade de cubos vista de cima, que sobe em grupos a cada frase, com um marcador na praça.
// Todo desenho é feito aqui, em quadradinhos e polígonos com as cores do tema: nenhuma imagem entra.
import { esc, gravacao, moldura } from "../base.mjs";
import { encaixar, largura, luz } from "./letra.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 2 a 8, até 32 letras cada. titulo (até 40 letras) e chamada (até 24): os do pedido, quando houver.
A última palavra de cada frase sai em cor, e a última palavra da chamada sai grande: termine as duas na palavra que importa.
Sem narração, não preencha "em": cada frase fica 2,2 segundos na tela. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const CENAS = ["joguinho", "foto", "icones", "cidade"];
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
const sorte = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };   // sempre os mesmos números: o desenho não muda de uma montagem para outra

// Os desenhos em pixel: cada letra é uma cor, o ponto é vazio.
const DESENHOS = {
  raio: ["....XX..", "...XX...", "..XX....", ".XXXXXX.", "....XX..", "...XX...", "..XX....", ".XX....."],
  coracao: [".XX..XX.", "XXXXXXXX", "XXOXXXXX", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX...", "........"],
  estrela: ["...XX...", "...XX...", "XXXXXXXX", ".XXOOXX.", "..XXXX..", ".XXXXXX.", ".XX..XX.", "X......X"],
  balao: [".XXXXXX.", "XXXXXXXX", "XOXOXOXX", "XXXXXXXX", ".XXXXXX.", "..XX....", ".XX.....", "........"],
  alvo: ["..XXXX..", ".X....X.", "X..XX..X", "X.XOOX.X", "X.XOOX.X", "X..XX..X", ".X....X.", "..XXXX.."],
  chama: ["...X....", "..XX....", "..XXX.X.", ".XXXXXX.", ".XXOOXX.", "XXXOOOXX", "XXOOOOXX", ".XXXXXX."],
  boneco: ["..EEEE..", ".ECCCCE.", ".CECCEC.", ".CCCCCC.", "..SSSS..", ".SSSSSS.", "C.SSSS.C", "..SSSS..", "..E..E..", ".EE..EE."],
  nuvem: ["..CCC....", ".CCCCCC..", "CCCCCCCCC"],
  morro: [".....XXXX.....", "...XXXXXXXX...", "..XXXXXXXXXX..", ".XXXXXXXXXXXX.", "XXXXXXXXXXXXXX"],
  duvida: [".XXX.", "X...X", "....X", "..XX.", "..X..", ".....", "..X.."],
  certo: ["......X", ".....X.", "X...X..", ".X.X...", "..X...."],
};
const ICONES = ["raio", "balao", "estrela", "alvo", "coracao", "chama"];
const pixel = (nome, cores, extra = "") => { const linhas = DESENHOS[nome], cols = linhas[0].length; let r = "";
  linhas.forEach((l, y) => { let x = 0; while (x < cols) { const c = l[x]; if (c === ".") { x++; continue; } let f = x; while (f < cols && l[f] === c) f++;
    r += `<rect x="${x}" y="${y}" width="${f - x}" height="1.03" fill="${cores[c]}"/>`; x = f; } });
  return `<svg ${extra} viewBox="0 0 ${cols} ${linhas.length}" shape-rendering="crispEdges">${r}</svg>`; };

export function montar({ r, tema, pele, dados }) {
  const cena = pele.cena;
  if (!CENAS.includes(cena)) throw new Error(`o roteiro bloco não conhece a cena "${cena}"`);
  if (!Array.isArray(dados.frases) || dados.frases.length < 2 || dados.frases.length > 8) throw new Error("o roteiro bloco pede de 2 a 8 frases");
  dados.frases.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 32) throw new Error(`a frase ${k + 1} tem mais de 32 letras: "${f.texto}"`); });
  if (dados.titulo && String(dados.titulo).length > 40) throw new Error("o título tem mais de 40 letras");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");
  const fr = dados.frases.map((f) => String(f.texto).trim()), n = fr.length, titulo = dados.titulo ? String(dados.titulo).trim() : "", chamada = dados.chamada ? String(dados.chamada).trim() : "";

  // O tempo: o desenho abre, cada frase fica na tela até a próxima, e a chamada fecha.
  const em = dados.frases.map((f, k) => typeof f.em === "number" ? f.em : +(0.8 + k * 2.2).toFixed(2));
  const duracao = g ? g.duracao : +(0.8 + n * 2.2 + (chamada ? 2.0 : 0.4)).toFixed(2);
  const fecho = chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.4 : 0.3) || t > fecho - 0.4) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,4 segundo, e a primeira entra depois de 0,3`); });
  const ate = em.map((t, k) => (k < n - 1 ? em[k + 1] : fecho));
  const telas = [...fr.map((_, k) => ({ em: em[k], ate: ate[k] })), ...(chamada ? [{ em: fecho, ate: duracao, fim: true }] : [])], N = telas.length;

  const P = tema.principal, S = tema.secundaria, C = tema.claro, E = tema.escuro;
  const sobre = (cor) => (luz(cor) > 0.45 ? E : C);   // a tinta que se lê em cima de uma cor
  const noEscuro = luz(S) > 0.16 ? S : C;             // o destaque que se lê em cima do escuro
  const U = (v) => +(v * u).toFixed(1);
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;
  const ln = (o) => o.linhas.map((l) => `<span class="ln">${esc(l)}</span>`).join("");
  const comDestaque = (o) => o.linhas.map((l, i) => { const p = l.split(" ");
    if (i < o.linhas.length - 1) return `<span class="ln">${esc(l)}</span>`;
    return p.length > 1 || o.linhas.length > 1 ? `<span class="ln">${esc(p.slice(0, -1).join(" "))} <b>${esc(p[p.length - 1])}</b></span>` : `<span class="ln"><b>${esc(l)}</b></span>`; }).join("");
  const mostra = (sel, t, modo = "flex") => `tl.set("${sel}", {display:"${modo}"}, ${t});`;
  const some = (sel, t) => `tl.set("${sel}", {display:"none"}, ${t});`;
  const frases = (Z, medir, classe = "") => fr.map((t, k) => { const o = medir(t);
    return `<div class="fz ${classe}" id="z${k}" style="${ret(Z)}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div>`; }).join("\n");
  const trocaFrases = (de = `opacity:0, y:${U(2)}`, ease = "power3.out") => fr.map((_, k) => `${mostra(`#z${k}`, em[k])} tl.fromTo("#z${k} .tx", {${de}}, {opacity:1, y:0, scale:1, duration:0.28, ease:"${ease}"}, ${em[k]}); ${k < n - 1 || chamada ? some(`#z${k}`, ate[k]) : ""}`).join("\n");
  const contador = (id, textos) => textos.map((t, j) => `<span id="${id}${j}">${esc(t)}</span>`).join("");
  const trocaContador = (id) => telas.map((t, j) => `${mostra(`#${id}${j}`, t.em, "inline")} ${j < N - 1 ? some(`#${id}${j}`, t.ate) : ""}`).join("\n");
  // Onde ficam o desenho e o texto: um em cima do outro no vídeo em pé, lado a lado no deitado.
  const AZ = deitado ? { x: W * 0.06, y: H * 0.16, w: W * 0.36, h: H * 0.68 } : { x: 12, y: H * 0.13, w: W - 24, h: H * 0.38 };
  const TZ = deitado ? { x: W * 0.47, y: H * 0.22, w: W * 0.47, h: H * 0.56 } : { x: 8, y: H * 0.57, w: W - 16, h: H * 0.29 };
  let corpo = "", css = "", anima = "";

  if (cena === "joguinho") {
    const chaoH = H * 0.14, chaoY = H - chaoH, passo = (W - 16) / N, bs = Math.min(10, passo - 1.5), hs = Math.min(13, bs * 1.5), hw = hs * 0.8;
    const by = chaoY - hs - bs - Math.min(9, H * 0.06), bx = (j) => 8 + passo * j + (passo - bs) / 2, salto = chaoY - hs - (by + bs);
    const zh = Math.min(deitado ? 30 : 46, by - 15 - 6), Z = { x: deitado ? W * 0.16 : 7, y: 15 + (by - 15 - 6 - zh) / 2, w: deitado ? W * 0.68 : W - 14, h: zh };
    const medir = (t) => encaixarMono(t, Z.w - 9, Z.h - 9, { max: 6.4, min: 2.4 });
    const Fim = chamada ? encaixarMono(chamada.toUpperCase(), Z.w - 9, Z.h - 9, { max: 8, min: 2.4 }) : null;
    const T = titulo ? encaixarMono(titulo.toUpperCase(), W - 14 - 30, 3.6, { max: 2.6, min: 1.3, entre: 1.2 }) : null;
    const fase = telas.map((_, j) => `FASE ${String(j + 1).padStart(2, "0")}/${String(N).padStart(2, "0")}`);
    corpo = `${[[-6, Z.y + Z.h * 0.25, 16], [W - 13, Z.y + Z.h * 0.62, 21], [W * 0.3, 10.6, 12]].map(([x, y, lw], i) => pixel("nuvem", { C }, `class="nuvem" id="n${i}" style="left:${px(x)};top:${px(y)};width:${px(lw)};height:${px(lw / 3)}"`)).join("")}
${pixel("morro", { X: S }, `class="morro" preserveAspectRatio="none" style="left:${px(W * 0.04)};top:${px(chaoY - 13)};width:${px(42)};height:${px(13.2)}"`)}${pixel("morro", { X: S }, `class="morro" preserveAspectRatio="none" style="left:${px(W * 0.62)};top:${px(chaoY - 8)};width:${px(30)};height:${px(8.2)}"`)}
<div id="chao" style="top:${px(chaoY)};height:${px(chaoH)}"></div>
${telas.map((_, j) => `<div class="bq" id="k${j}" style="left:${px(bx(j))};top:${px(by)};width:${px(bs)};height:${px(bs)}">${pixel("duvida", { X: E }, `class="q"`)}${pixel("certo", { X: sobre(S) }, `class="v"`)}</div>`).join("")}
${pixel("boneco", { E, C, S }, `id="heroi" style="left:0;top:${px(chaoY - hs)};width:${px(hw)};height:${px(hs)}"`)}
<div id="placar"><span>${T ? `<span data-conferir="titulo" style="font-size:${px(T.tam)}">${esc(T.linhas.join(" "))}</span>` : ""}</span><span id="fase" data-conferir="fase">${contador("f", fase)}</span></div>
<div id="caixa" style="${ret(Z)}"></div>
${frases(Z, medir, "fala")}
${Fim ? `<div class="fz fala fim" id="zc" style="${ret(Z)}"><div class="tx" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}`;
    css = `#fundo { background:${P}; }
.nuvem, .morro, #heroi { position:absolute; display:block; } .nuvem { opacity:.9; }
#chao { position:absolute; left:0; width:100%; background-color:${E}; border-top:${px(1.6)} solid ${S}; background-image:linear-gradient(rgb(70,70,70) ${px(0.4)}, transparent ${px(0.4)}), linear-gradient(90deg, rgb(70,70,70) ${px(0.4)}, transparent ${px(0.4)}); background-size:${px(8)} ${px(4)}; }
.bq { position:absolute; background:${C}; box-shadow:inset 0 0 0 ${px(0.6)} ${E}, inset ${px(-1.2)} ${px(-1.2)} 0 ${px(0.6)} rgba(0,0,0,.18); display:flex; align-items:center; justify-content:center; }
.bq svg { width:52%; height:62%; display:block; } .bq .v { display:none; width:62%; height:46%; }
#placar { position:absolute; left:${px(7)}; top:${px(6)}; width:${px(W - 14)}; display:flex; justify-content:space-between; align-items:center; color:${sobre(P)}; font-family:${MONO}; font-weight:700; font-size:${px(2.6)}; line-height:1.2; white-space:nowrap; } #fase span { display:none; }
#caixa { position:absolute; background:${E}; box-shadow:inset 0 0 0 ${px(0.8)} ${E}, inset 0 0 0 ${px(1.5)} ${C}, ${px(1)} ${px(1)} 0 rgba(0,0,0,.35); }
.fz { position:absolute; display:none; align-items:center; justify-content:flex-start; padding:0 ${px(4.5)}; }
.fala .tx { color:${C}; font-family:${MONO}; font-weight:700; line-height:1.3; } .fala .tx b { font-weight:inherit; color:${noEscuro}; }
.fala.fim { justify-content:center; text-align:center; } .fala.fim .tx { color:${noEscuro}; }`;
    anima = `${[0, 1, 2].map((i) => `tl.to("#n${i}", {x:${U(i === 2 ? 8 : -3)}, duration:${duracao}, ease:"none"}, 0);`).join("\n")}
tl.set("#heroi", {x:${U(-hw - 2)}}, 0);
${telas.map((t, j) => { const x = U(bx(j) + bs / 2 - hw / 2), a = Math.max(0, +(t.em - 0.3).toFixed(2)), b = +(t.em + 0.16).toFixed(2);
    return `tl.to("#heroi", {x:${x}, duration:${(t.em - a).toFixed(2)}, ease:"steps(5)"}, ${a}); tl.to("#heroi", {y:${-U(salto)}, duration:0.16, ease:"power2.out", yoyo:true, repeat:1}, ${t.em});
tl.set("#k${j}", {backgroundColor:"${S}"}, ${b}); tl.set("#k${j} .q", {display:"none"}, ${b}); tl.set("#k${j} .v", {display:"block"}, ${b}); tl.to("#k${j}", {y:${-U(1.6)}, duration:0.08, ease:"power1.out", yoyo:true, repeat:1}, ${b});`; }).join("\n")}
${trocaContador("f")}
${trocaFrases("opacity:0", "steps(3)")}
${Fim ? `${mostra("#zc", fecho)} tl.fromTo("#zc .tx", {opacity:0}, {opacity:1, duration:0.12, ease:"steps(2)", repeat:3, yoyo:true}, ${fecho}); tl.set("#zc .tx", {opacity:1}, ${(fecho + 0.6).toFixed(2)});` : ""}`;
  } else if (cena === "foto") {
    const medir = (t) => encaixar(t, TZ.w, TZ.h, { max: 9.4, min: 3, entre: 1.1 });
    const T = titulo ? encaixar(titulo, W - 14, 3, { alta: true, max: 2.2, min: 1.5, espaco: 0.12 }) : null;
    const rotulo = T ? `<div class="rot"><span data-conferir="titulo" data-pode-sobrepor style="font-size:${px(T.tam)}">${esc(T.linhas.join(" "))}</span></div>` : "";
    const fone = `<svg class="fone" viewBox="0 0 60 104" stroke-linejoin="round"><rect x="3" y="2" width="54" height="100" rx="9" fill="rgb(255,255,255)" stroke="${E}" stroke-width="2.4"/><rect x="23" y="6" width="14" height="2.4" rx="1.2" fill="${E}"/>
<rect x="9" y="14" width="42" height="30" rx="3" fill="${P}"/><circle cx="20" cy="24" r="4" fill="${C}"/><path d="M9 41 L24 29 L33 36 L41 30 L51 39 V41 Q51 44 48 44 H12 Q9 44 9 41 Z" fill="${S}"/>
<rect x="9" y="50" width="34" height="3.4" rx="1.7" fill="${E}"/><rect x="9" y="58" width="42" height="2.4" rx="1.2" fill="rgb(190,190,190)"/><rect x="9" y="64" width="38" height="2.4" rx="1.2" fill="rgb(190,190,190)"/><rect x="9" y="70" width="26" height="2.4" rx="1.2" fill="rgb(190,190,190)"/>
<rect x="9" y="82" width="42" height="10" rx="5" fill="${E}"/><rect x="22" y="86" width="16" height="2" rx="1" fill="${C}"/></svg>`;
    const cp = chamada.split(/\s+/), antes = cp.slice(0, -1).join(" "), ultima = cp[cp.length - 1] || "";
    const FZ = { x: 8, y: H * 0.34, w: W - 16, h: H * 0.42 };
    const A = chamada && antes ? encaixar(antes, FZ.w, FZ.h * 0.26, { max: 6, min: 2.6 }) : null, B = chamada ? encaixar(ultima, FZ.w * 0.78, FZ.h * 0.5, { alta: true, max: 17, min: 3 }) : null;
    // O laço à mão: uma volta e um pouco, abrindo de leve, na medida da palavra (em unidades u).
    const lw = B ? Math.max(...B.linhas.map((l) => largura(l, true))) * B.tam + 12 : 0, lh = B ? B.linhas.length * B.tam + 4.8 : 0;
    const laco = Array.from({ length: 73 }, (_, i) => { const a = (-100 + i * (385 / 72)) * Math.PI / 180, f = 0.94 + 0.06 * (i / 72);
      return `${i ? "L" : "M"}${(lw / 2 + Math.cos(a) * (lw / 2 - 0.6) * f).toFixed(2)} ${(lh / 2 + Math.sin(a) * (lh / 2 - 0.5) * f + Math.sin(i * 0.5) * 0.12).toFixed(2)}`; }).join(" ");
    corpo = `${fr.map((t, k) => { const escura = k % 2 === 0, o = medir(t);
      return `<div class="tela ${escura ? "noite" : "dia"}" id="t${k}">${rotulo}<div class="arte" style="${ret(AZ)}">${escura ? pixel(ICONES[(k / 2) % ICONES.length | 0], { X: P, O: noEscuro }, `class="icone"`) : fone}</div>
<div class="fz" style="${ret(TZ)}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${comDestaque(o)}</div></div></div>`; }).join("\n")}
${B ? `<div class="tela noite" id="tc">${rotulo}<div class="arte" style="left:${px(W / 2 - 7)};top:${px(H * 0.16)};width:${px(14)};height:${px(14)}">${pixel("chama", { X: P, O: noEscuro }, `class="icone"`)}</div>
<div id="fim" style="${ret(FZ)}">${A ? `<div class="antes" data-conferir="chamada" style="font-size:${px(A.tam)}">${ln(A)}</div>` : ""}<div class="roda"><div class="grande" data-conferir="palavra da chamada" style="font-size:${px(B.tam)}">${ln(B)}</div>
<svg viewBox="0 0 ${lw.toFixed(2)} ${lh.toFixed(2)}" preserveAspectRatio="none"><path id="laco" d="${laco}" fill="none" stroke="${noEscuro}" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/></svg></div></div></div>` : ""}`;
    css = `.tela { position:absolute; inset:0; display:none; } .noite { background:${E}; color:${C}; } .dia { background:${C}; color:${E}; }
.rot { position:absolute; left:${px(7)}; top:${px(6)}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; line-height:1.2; white-space:nowrap; opacity:.7; }
.arte { position:absolute; display:flex; align-items:center; justify-content:center; } .icone { width:auto; height:${deitado ? "64%" : "86%"}; aspect-ratio:1; display:block; } .fone { height:100%; width:auto; display:block; rotate:-5deg; filter:drop-shadow(${px(1)} ${px(1.4)} 0 rgba(0,0,0,.2)); }
.fz { position:absolute; display:flex; align-items:${deitado ? "center" : "flex-start"}; justify-content:${deitado ? "flex-start" : "center"}; text-align:${deitado ? "left" : "center"}; }
.tx { font-weight:800; line-height:1.1; letter-spacing:-.01em; } .noite .tx b { font-weight:inherit; color:${noEscuro}; } .dia .tx b { font-weight:inherit; color:${P}; }
#fim { position:absolute; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:${px(3)}; text-align:center; }
.antes { font-weight:600; line-height:1.14; } .roda { position:relative; padding:${px(2.4)} ${px(6)}; } .grande { font-weight:900; text-transform:uppercase; line-height:1; letter-spacing:-.01em; }
.roda svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }`;
    anima = `${fr.map((_, k) => `${mostra(`#t${k}`, em[k], "block")} ${k < n - 1 || chamada ? some(`#t${k}`, ate[k]) : ""}
tl.fromTo("#t${k} .arte", {scale:0.7, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"${k % 2 ? "back.out(1.6)" : "steps(4)"}"}, ${em[k]}); tl.fromTo("#t${k} .tx", {opacity:0, y:${U(2)}}, {opacity:1, y:0, duration:0.28, ease:"power3.out"}, ${(em[k] + 0.1).toFixed(2)});`).join("\n")}
${B ? `${mostra("#tc", fecho, "block")} tl.fromTo("#tc .arte", {scale:0, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"steps(4)"}, ${fecho}); tl.fromTo("#fim", {opacity:0, y:${U(2)}}, {opacity:1, y:0, duration:0.25, ease:"power3.out"}, ${fecho});
tl.to("#laco", {strokeDashoffset:0, duration:0.5, ease:"power2.inOut"}, ${(fecho + 0.25).toFixed(2)});` : ""}`;
  } else if (cena === "icones") {
    const medir = (t) => encaixar(t, TZ.w * 0.92, TZ.h, { max: 9, min: 3, entre: 1.12 });
    const T = titulo ? encaixar(titulo, W - 14, 3, { alta: true, max: 2.2, min: 1.5, espaco: 0.12 }) : null;
    const FUNDOS = [[E, C, { X: P, O: noEscuro }, noEscuro], [P, sobre(P), { X: sobre(P), O: E }, sobre(P) === E ? C : E], [C, E, { X: E, O: P }, P]];   // fundo, tinta, cores do ícone, destaque
    const FZ = { x: 8, y: H * 0.3, w: W - 16, h: H * 0.4 }, Fim = chamada ? encaixar(chamada, FZ.w, FZ.h, { alta: true, max: 14, min: 3, entre: 1 }) : null;
    const digitada = (o) => { const ult = o.linhas.length - 1, pal = o.linhas[ult].split(" "), ini = pal.length > 1 || ult > 0 ? o.linhas[ult].length - pal[pal.length - 1].length : 0;
      return o.linhas.map((l, li) => `<span class="ln">${[...l].map((c, ci) => `<i${li === ult && ci >= ini ? ' class="d"' : ""}>${c === " " ? "&nbsp;" : esc(c)}</i>`).join("")}${li === ult ? `<u class="cur"></u>` : ""}</span>`).join(""); };
    corpo = `${T ? `<div class="rot"><span data-conferir="titulo" style="font-size:${px(T.tam)}">${esc(T.linhas.join(" "))}</span></div>` : ""}
${fr.map((_, k) => `<div class="arte" id="i${k}" style="${ret(AZ)}">${pixel(ICONES[k % ICONES.length], FUNDOS[k % 3][2], `class="icone"`)}</div>`).join("\n")}
${fr.map((t, k) => { const o = medir(t); return `<div class="fz" id="z${k}" style="${ret(TZ)};--d:${FUNDOS[k % 3][3]}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(o.tam)}">${digitada(o)}</div></div>`; }).join("\n")}
${Fim ? `<div id="calor" style="left:${px(W / 2 - 36)};top:${px(H / 2 - 36)};width:${px(72)};height:${px(72)}"></div><div class="fz" id="zc" style="${ret(FZ)}"><div class="grande" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}`;
    css = `#fundo { background:${E}; } #root { color:${C}; }
.rot { position:absolute; left:${px(7)}; top:${px(6)}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; line-height:1.2; white-space:nowrap; opacity:.7; }
.arte { position:absolute; display:none; align-items:center; justify-content:center; } .icone { width:auto; height:${deitado ? "64%" : "86%"}; aspect-ratio:1; display:block; }
.fz { position:absolute; display:none; align-items:${deitado ? "center" : "flex-start"}; justify-content:${deitado ? "flex-start" : "center"}; text-align:${deitado ? "left" : "center"}; }
.tx { font-weight:800; line-height:1.12; letter-spacing:-.01em; } .tx i { font-style:normal; visibility:hidden; } .tx i.d { color:var(--d); }
.cur { display:inline-block; width:.5em; height:.86em; margin-left:.08em; vertical-align:-.08em; background:var(--d); text-decoration:none; }
#calor { position:absolute; display:none; border-radius:50%; background:radial-gradient(circle, ${S} 0%, ${P} 38%, transparent 70%); filter:blur(${px(5)}); opacity:.85; }
#zc { align-items:center; justify-content:center; text-align:center; } .grande { color:${C}; font-weight:900; text-transform:uppercase; line-height:1; letter-spacing:-.01em; text-shadow:0 0 .5em ${E}, 0 .06em .14em ${E}; }`;
    anima = `tl.to(".cur", {opacity:0, duration:0.01, repeat:${Math.ceil(duracao / 0.3)}, repeatDelay:0.3, yoyo:true}, 0);
${fr.map((t, k) => { const [bg, tinta] = FUNDOS[k % 3], letras = t.length, pa = Math.min(0.04, 0.9 / letras).toFixed(3);
      return `tl.set("#fundo", {backgroundColor:"${bg}"}, ${em[k]}); tl.set("#root", {color:"${tinta}"}, ${em[k]}); ${mostra(`#i${k}`, em[k])} ${mostra(`#z${k}`, em[k])}
tl.fromTo("#i${k} .icone", {scale:0.3}, {scale:1, duration:0.3, ease:"steps(4)"}, ${em[k]}); tl.to("#z${k} .tx i", {visibility:"visible", duration:0.001, stagger:${pa}}, ${(em[k] + 0.1).toFixed(2)});
${k < n - 1 || chamada ? `${some(`#i${k}`, ate[k])} ${some(`#z${k}`, ate[k])}` : ""}`; }).join("\n")}
${Fim ? `tl.set("#fundo", {backgroundColor:"${E}"}, ${fecho}); tl.set("#root", {color:"${C}"}, ${fecho}); ${mostra("#calor", fecho, "block")} ${mostra("#zc", fecho)}
tl.fromTo("#calor", {scale:0.2, opacity:0}, {scale:1, opacity:0.85, duration:0.5, ease:"power2.out"}, ${fecho}); tl.to("#calor", {scale:1.15, duration:1.2, ease:"sine.inOut"}, ${(fecho + 0.5).toFixed(2)});
tl.fromTo("#zc .grande", {scale:0.7, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(1.8)"}, ${(fecho + 0.1).toFixed(2)});` : ""}`;
  } else {
    const CZ = deitado ? { x: W * 0.03, y: H * 0.1, w: W * 0.52, h: H * 0.82 } : { x: 4, y: H * 0.14, w: W - 8, h: H * 0.48 };
    const Z = deitado ? { x: W * 0.59, y: H * 0.26, w: W * 0.36, h: H * 0.48 } : { x: 8, y: H * 0.66, w: W - 16, h: H * 0.24 };
    const medir = (t) => encaixar(t, Z.w, Z.h, { alta: true, max: 9, min: 2.8, entre: 1.02 });
    const Fim = chamada ? encaixar(chamada, Z.w - 10, Math.min(Z.h, 22) - 6, { alta: true, max: 6.6, min: 2.6, entre: 1.06 }) : null;
    const T = titulo ? encaixar(titulo, W - 14 - 26, 3, { alta: true, max: 2.2, min: 1.5, espaco: 0.12 }) : null;
    const lote = telas.map((_, j) => `LOTE ${String(j + 1).padStart(2, "0")}/${String(N).padStart(2, "0")}`);
    const G = 6, pts = (a) => a.map(([x, y]) => `${x},${y}`).join(" ");
    const cubo = (i, j, z, cor) => { const sx = (i - j) * 8, sy = (i + j) * 4;
      const topo = pts([[sx, sy - z], [sx + 8, sy + 4 - z], [sx, sy + 8 - z], [sx - 8, sy + 4 - z]]), esq = pts([[sx - 8, sy + 4 - z], [sx, sy + 8 - z], [sx, sy + 8], [sx - 8, sy + 4]]), dir = pts([[sx, sy + 8 - z], [sx + 8, sy + 4 - z], [sx + 8, sy + 4], [sx, sy + 8]]);
      return cor ? `<polygon points="${topo}" fill="${cor}"/><polygon points="${esq}" fill="${cor}"/><polygon points="${esq}" fill="rgba(0,0,0,.22)"/><polygon points="${dir}" fill="${cor}"/><polygon points="${dir}" fill="rgba(0,0,0,.42)"/>`
        : `<polygon points="${topo}" fill="rgb(240,240,240)"/><polygon points="${esq}" fill="rgb(198,198,198)"/><polygon points="${dir}" fill="rgb(150,150,150)"/>`; };
    const lotes = [];
    for (let s = 0; s <= 2 * (G - 1); s++) for (let i = 0; i < G; i++) { const j = s - i; if (j < 0 || j >= G || ((i === 2 || i === 3) && (j === 2 || j === 3))) continue;
      const a = sorte(i * 7 + j * 3 + 1), z = 5 + Math.floor(sorte(i * 11 + j * 17 + 5) * 4) * 4.5, grupo = Math.floor(sorte(i * 13 + j * 5 + 9) * N) % N;
      lotes.push(`<g class="pr g${grupo}">${cubo(i, j, z, a < 0.12 ? P : a < 0.2 ? S : null)}</g>`); }
    corpo = `<svg id="cidade" viewBox="-50 -22 100 76" style="${ret(CZ)}" stroke="${E}" stroke-width=".3" stroke-linejoin="round">
<polygon points="${pts([[0, 0], [48, 24], [48, 26.4], [0, 50.4], [-48, 26.4], [-48, 24]])}" fill="rgb(170,170,170)"/><polygon points="${pts([[0, 0], [48, 24], [0, 48], [-48, 24]])}" fill="rgb(226,226,226)"/>
<polygon points="${pts([[0, 16], [16, 24], [0, 32], [-16, 24]])}" fill="${S}"/>
${lotes.join("")}
<g id="pino"><path d="M0 24 C -3 17 -6.5 14 -6.5 9.5 A 6.5 6.5 0 1 1 6.5 9.5 C 6.5 14 3 17 0 24 Z" fill="${P}" stroke-width=".5"/><circle cx="0" cy="9.5" r="2.5" fill="${C}" stroke-width=".5"/></g></svg>
<div id="cima"><span id="lote" data-conferir="lote">${contador("l", lote)}</span><span>${T ? `<span data-conferir="titulo" style="font-size:${px(T.tam)}">${esc(T.linhas.join(" "))}</span>` : ""}</span></div>
${frases(Z, medir, "grande")}
${Fim ? `<div class="fz" id="zc" style="${ret(Z)}"><div class="botao" data-conferir="chamada" style="font-size:${px(Fim.tam)}">${ln(Fim)}</div></div>` : ""}`;
    css = `#fundo { background:${C}; background-image:radial-gradient(rgb(200,200,200) ${px(0.22)}, transparent ${px(0.26)}); background-size:${px(4)} ${px(4)}; }
#cidade { position:absolute; overflow:visible; }
#cima { position:absolute; left:${px(7)}; top:${px(6)}; width:${px(W - 14)}; display:flex; justify-content:space-between; align-items:center; color:${E}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; font-size:${px(2.2)}; line-height:1.2; white-space:nowrap; }
#lote { padding:${px(0.8)} ${px(1.6)}; background:${E}; color:${C}; } #lote span { display:none; }
.fz { position:absolute; display:none; align-items:${deitado ? "center" : "flex-start"}; justify-content:${deitado ? "flex-start" : "center"}; text-align:${deitado ? "left" : "center"}; }
.grande .tx { color:${E}; font-weight:900; text-transform:uppercase; line-height:1.02; letter-spacing:-.01em; } .grande .tx b { font-weight:inherit; color:${P}; }
.botao { padding:.55em 1.2em; border-radius:.5em; background:${P}; color:${sobre(P)}; font-weight:900; text-transform:uppercase; line-height:1.06; text-align:center; box-shadow:${px(0.7)} ${px(0.7)} 0 ${E}; }`;
    anima = `tl.set(".pr", {opacity:0}, 0);
tl.fromTo("#pino", {y:-14, opacity:0}, {y:0, opacity:1, duration:0.4, ease:"bounce.out"}, 0.2);
tl.to("#pino", {y:-2.4, duration:0.5, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.ceil(duracao / 0.5))}}, 0.7);
${telas.map((t, j) => `tl.fromTo(".g${j}", {y:7, opacity:0}, {y:0, opacity:1, duration:0.4, ease:"back.out(1.6)", stagger:0.03}, ${t.em});`).join("\n")}
${trocaContador("l")}
${trocaFrases()}
${Fim ? `${mostra("#zc", fecho)} tl.fromTo("#zc .botao", {scale:0.6, opacity:0}, {scale:1, opacity:1, duration:0.3, ease:"back.out(2)"}, ${fecho});` : ""}`;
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
  frases: ["Responsabilização do fornecedor", "Internacionalização da marca", "Sustentabilidade da cadeia local", "Desenvolvimento profissional",
    "Acompanhamento dos resultados", "Compartilhamento responsável", "Reposicionamento da empresa", "Transformação digital planejada"].map((texto) => ({ texto })) };
