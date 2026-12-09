// Roteiro "objeto": o texto mora dentro de um objeto conhecido, e cada frase acrescenta uma peça a ele. Não precisa de gravação.
// dados: { frases: [{texto, em?}], titulo, chamada, gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "painel" | "cupom" | "linha" | "planta" | "ficcao" | "diagrama" | "agenda" | "antigo" | "etiquetas" }
//   painel:    quadro de letras que viram, uma frase por fileira; a última fileira em cor; relógio no canto.
//   cupom:     um cupom sai de uma impressora, linha a linha, em letra de máquina; a última frase numa faixa escura.
//   linha:     um mapa de linha: o traço avança e cada estação acende, uma frase por estação.
//   planta:    folha de planta técnica: um desenho ganha um traço e um número a cada frase, com a frase embaixo.
//   ficcao:    painel de ficção: anéis girando, um número grande no centro e a frase numa caixa.
//   diagrama:  caixas ligadas por linhas ao redor de um nó central em cor (o título).
//   agenda:    cartões claros empilhados, como os de um aplicativo de agenda: número num bloco e a frase ao lado.
//   antigo:    céu e colina de computador antigo, a frase em letra de efeito e uma janela onde um desenho se faz passo a passo.
//   etiquetas: um celular com contorno de adesivo, a primeira frase gigante e as outras como etiquetas coladas.
import { ajustar, esc, gravacao, moldura } from "../base.mjs";
import { encaixar, largura, luz } from "./letra.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 2 a 8, até 32 letras cada. titulo (até 40 letras) e chamada (até 24): os do pedido, quando houver.
A última frase é a que o objeto destaca (a fileira em cor, a faixa do cupom, a estação final): ponha a conclusão por último.
No estilo de etiquetas a primeira frase fica gigante: prefira a mais curta (uma data, um número, uma palavra).
No estilo de tela de ficção o centro mostra o primeiro número que aparecer em cada frase; sem número, mostra a ordem dela.
Sem narração, não preencha "em": cada frase entra 1,8 segundo depois da anterior. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const CENAS = ["painel", "cupom", "linha", "planta", "ficcao", "diagrama", "agenda", "antigo", "etiquetas"];
const MONO = `ui-monospace, "DejaVu Sans Mono", "Courier New", monospace`;   // toda letra de máquina tem 0,6 de largura: a conta não depende de qual delas a máquina tem

export function montar({ r, tema, pele, dados }) {
  const cena = pele.cena;
  if (!CENAS.includes(cena)) throw new Error(`o roteiro objeto não conhece a cena "${cena}"`);
  if (!Array.isArray(dados.frases) || dados.frases.length < 2 || dados.frases.length > 8) throw new Error("o roteiro objeto pede de 2 a 8 frases");
  dados.frases.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 32) throw new Error(`a frase ${k + 1} tem mais de 32 letras: "${f.texto}"`); });
  if (dados.titulo && String(dados.titulo).length > 40) throw new Error("o título tem mais de 40 letras");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");
  const fr = dados.frases.map((f) => String(f.texto).trim()), n = fr.length, titulo = dados.titulo ? String(dados.titulo).trim() : "", chamada = dados.chamada ? String(dados.chamada).trim() : "";

  // O tempo: o objeto abre, cada frase entra na sua vez e a chamada fecha.
  const em = dados.frases.map((f, k) => typeof f.em === "number" ? f.em : +(0.6 + k * 1.8).toFixed(2));
  const duracao = g ? g.duracao : +(0.6 + n * 1.8 + (chamada ? 2.0 : 0.8)).toFixed(2);
  const fecho = chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.4 : 0.3) || t > fecho - 0.4) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,4 segundo, e a primeira entra depois de 0,3`); });
  const ate = em.map((t, k) => (k < n - 1 ? em[k + 1] : fecho));

  const sobre = luz(tema.principal) > 0.45 ? tema.escuro : tema.claro;   // a tinta que se lê em cima da cor principal
  const U = (v) => +(v * u).toFixed(1);
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;
  const ln = (o) => o.linhas.map((l) => `<span class="ln">${esc(l)}</span>`).join("");
  const cantos = (cor) => `<div id="cantos" style="color:${cor}"><i style="left:${px(4)};top:${px(4)};border-width:${px(0.25)} 0 0 ${px(0.25)}"></i><i style="right:${px(4)};top:${px(4)};border-width:${px(0.25)} ${px(0.25)} 0 0"></i><i style="left:${px(4)};bottom:${px(4)};border-width:0 0 ${px(0.25)} ${px(0.25)}"></i><i style="right:${px(4)};bottom:${px(4)};border-width:0 ${px(0.25)} ${px(0.25)} 0"></i></div>`;
  const entra = (sel, t, de = `opacity:0, y:${U(2)}`, dur = 0.3) => `tl.fromTo("${sel}", {${de}}, {opacity:1, y:0, x:0, scale:1, duration:${dur}, ease:"power3.out"}, ${t});`;
  const mostra = (sel, t, modo = "block") => `tl.set("${sel}", {display:"${modo}"}, ${t});`;
  const some = (sel, t) => `tl.set("${sel}", {display:"none"}, ${t});`;
  const risca = (sel, t, dur = 0.5) => `tl.fromTo("${sel}", {strokeDashoffset:1000}, {strokeDashoffset:0, duration:${dur}, ease:"power1.inOut"}, ${t});`;
  let corpo = "", css = "", anima = "";

  if (cena === "painel") {
    // Quantas letras por fileira: 32 no formato deitado; em pé, 16, ou o tamanho da palavra mais comprida.
    const topo = 21, pe = chamada ? 17 : 8, gap = 0.5, sep = 1.6;
    const quebra = (f, c) => { const L = []; let a = ""; for (const p of f.split(/\s+/)) { const t = a ? `${a} ${p}` : p; if ([...t].length <= c) a = t; else { L.push(a); a = p; } } L.push(a); return L; };
    const medir = (c) => { const filas = fr.map((f) => quebra(f, c)), R = filas.reduce((s, l) => s + l.length, 0), cw = (W - 12 - (c - 1) * gap) / c, ch = Math.min(cw * 1.5, (H - topo - pe - (n - 1) * sep) / R - gap);
      return { cols: c, filas, R, cw, ch, tam: Math.min(cw * 1.05, ch * 0.74) }; };
    // Quantas letras por fileira: 32 no formato deitado; em pé, de 16 (ou a palavra mais comprida) a 32, a conta que der a maior letra.
    let M = medir(deitado ? 32 : Math.min(32, Math.max(16, ...fr.flatMap((f) => f.split(/\s+/)).map((p) => [...p].length))));
    for (let c = M.cols + 1; c <= 32; c++) { const x = medir(c); if (x.tam > M.tam + 0.05) M = x; }
    const { cols, filas, R, cw, ch, tam } = M, alto = R * (ch + gap) + (n - 1) * sep, y0 = topo, vazias = Math.max(0, Math.floor((H - topo - pe - alto) / (ch + gap)));
    const SORTE = "ABCDEFGHJKLMNPRSTUVXZ0123456789";
    const fila = (txt, k, j, ultima) => `<div class="fl f${k}${ultima ? " fim" : ""}">${Array.from({ length: cols }, (_, c) => { const ch1 = [...txt.toUpperCase()][c];
      return ch1 && ch1 !== " " ? `<span class="c l"><b><span>&nbsp;</span><span>${SORTE[(k * 31 + j * 13 + c * 17) % SORTE.length]}</span><span>${SORTE[(k * 7 + j * 5 + c * 11 + 3) % SORTE.length]}</span><span>${esc(ch1)}</span></b></span>` : `<span class="c"></span>`; }).join("")}</div>`;
    const S = Math.ceil(duracao), hora = (s) => { const t = 12 * 3600 + s; return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map((v) => String(v).padStart(2, "0")).join(":"); };
    const T = titulo ? encaixar(titulo, W - 12 - 30, 11, { max: 5, min: 2.6, entre: 1.1 }) : null;
    const C = chamada ? encaixar(chamada, W - 12, 8, { alta: true, max: 5, min: 2.6, espaco: 0.08 }) : null;
    corpo = `<div id="cima">${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : "<span></span>"}<div id="rel" data-conferir="relogio">${Array.from({ length: S }, (_, s) => `<span class="rl" id="rl${s}">${hora(s)}</span>`).join("")}</div></div>
<div id="quadro" data-conferir="painel">${filas.map((L, k) => L.map((t, j) => fila(t, k, j, j === L.length - 1)).join("")).join("")}${`<div class="fl">${`<span class="c"></span>`.repeat(cols)}</div>`.repeat(vazias)}</div>
${C ? `<div id="chamada" data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</div>` : ""}`;
    css = `#fundo { background:${tema.escuro}; }
#cima { position:absolute; left:${px(6)}; top:${px(7)}; width:${px(W - 12)}; height:${px(11)}; display:flex; justify-content:space-between; align-items:flex-end; border-bottom:${px(0.2)} solid rgba(255,255,255,.18); padding-bottom:${px(1.2)}; }
#titulo { color:${tema.claro}; font-weight:700; line-height:1.1; }
#rel { color:${tema.principal}; font-weight:600; font-size:${px(4)}; font-variant-numeric:tabular-nums; letter-spacing:.04em; white-space:nowrap; } .rl { display:none; }
#quadro { position:absolute; left:${px(6)}; top:${px(y0)}; width:${px(W - 12)}; }
.fl { display:flex; gap:${px(gap)}; margin-bottom:${px(gap)}; } .fl.fim { margin-bottom:${px(gap + sep)}; }
.c { position:relative; display:block; flex:none; width:${px(cw)}; height:${px(ch)}; background:rgba(255,255,255,.07); border-radius:${px(0.4)}; overflow:hidden; }
.c::after { content:""; position:absolute; left:0; right:0; top:50%; height:${px(0.14)}; background:rgba(0,0,0,.6); }
.c b { display:block; font-weight:700; font-size:${px(tam)}; color:${tema.claro}; text-align:center; } .c b span { display:block; height:${px(ch)}; line-height:${px(ch)}; }
#chamada { position:absolute; left:${px(6)}; width:${px(W - 12)}; bottom:${px(6)}; color:${tema.principal}; font-weight:800; text-transform:uppercase; letter-spacing:.08em; text-align:center; opacity:0; }`;
    anima = `${Array.from({ length: S }, (_, s) => `${mostra(`#rl${s}`, s, "inline")}${s < S - 1 ? some(`#rl${s}`, s + 1) : ""}`).join("\n")}
${fr.map((_, k) => `tl.to(".f${k} .l b", {y:${-U(3 * ch)}, duration:0.42, ease:"steps(3)", stagger:0.018}, ${em[k]});`).join("\n")}
tl.set(".f${n - 1} .l", {backgroundColor:"${tema.principal}"}, ${(em[n - 1] + 0.3).toFixed(2)}); tl.set(".f${n - 1} .l b", {color:"${sobre}"}, ${(em[n - 1] + 0.3).toFixed(2)});
${C ? entra("#chamada", fecho) : ""}`;
  } else if (cena === "cupom") {
    const pw = Math.min(W - 16, 84), inner = pw - 8, slot = H * (deitado ? 0.86 : 0.8), cabe = slot - (deitado ? 5 : H * 0.07);
    const tt = (f) => encaixar(titulo, inner, 40, { alta: true, max: 7.5 * f, min: 3, entre: 1, espaco: -0.01 });
    const hT = (f) => (titulo ? tt(f).linhas.length * tt(f).tam + 3.4 * f : 0) + 3, hR = (f) => 4.8 * f, hB = (f) => 8.4 * f, hC = (f) => (chamada ? 8 * f : 0), hF = 9;
    const f = ajustar((x) => hT(x) + (n - 1) * hR(x) + hB(x) + hC(x) + hF, cabe, { max: 1.9, min: 0.6 });
    const T = titulo ? tt(f) : null, mono = Math.min(2.5 * f, (inner - 7) / (Math.max(...fr.slice(0, -1).map((x) => x.length)) * 0.6)), ult = fr[n - 1];
    const tB = Math.min(3.6 * f, (inner - 5) / (largura(ult, true) * 1.04)), tC = chamada ? Math.min(4.4 * f, inner / (largura(chamada, true) * 1.04)) : 0;
    corpo = `<div id="saida"><div id="papel">
<div class="bl" id="cabp"><div class="in">${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : ""}<div class="tr"></div></div></div>
${fr.slice(0, -1).map((t, k) => `<div class="bl r" id="r${k}"><span class="t" data-conferir="linha${k + 1}">${esc(t.toUpperCase())}</span><span class="p"></span><span class="q">${String(k + 1).padStart(2, "0")}</span></div>`).join("\n")}
<div class="bl" id="faixa"><div class="fx"><span data-conferir="destaque" style="font-size:${px(tB)}">${esc(ult)}</span></div></div>
${chamada ? `<div class="bl" id="cham"><span data-conferir="chamada" style="font-size:${px(tC)}">${esc(chamada)}</span></div>` : ""}
<div class="bl" id="rodape"><div class="tr"></div><div class="barras"></div></div>
</div></div><div id="maq"><i></i><b></b></div>`;
    css = `#fundo { background:radial-gradient(ellipse at 50% 30%, rgba(255,255,255,.07), rgba(0,0,0,0) 60%), ${tema.escuro}; }
#saida { position:absolute; left:${px((W - pw) / 2)}; top:0; width:${px(pw)}; height:${px(slot)}; overflow:hidden; }
#papel { position:absolute; left:0; bottom:0; width:100%; background:${tema.claro}; color:${tema.escuro}; padding:0 ${px(4)}; box-shadow:0 0 ${px(3)} rgba(0,0,0,.5); }
.bl { display:none; overflow:hidden; } #cabp { display:block; }
#cabp .in { padding-top:${px(3)}; } #titulo { font-weight:900; text-transform:uppercase; letter-spacing:-.01em; line-height:1; text-align:center; }
.tr { margin-top:${px(1.7 * f)}; border-top:${px(0.2)} dashed ${tema.escuro}; }
.r { height:${px(hR(f))}; align-items:flex-end; gap:${px(1)}; font-family:${MONO}; font-size:${px(mono)}; line-height:1; padding-bottom:${px(0.9 * f)}; }
.r .t, .r .q { flex:none; white-space:nowrap; } .r .p { flex:1; border-bottom:${px(0.2)} dotted ${tema.escuro}; margin-bottom:${px(0.5)}; }
#faixa { height:${px(hB(f))}; } .fx { margin-top:${px(1.4 * f)}; height:${px(5.6 * f)}; background:${tema.escuro}; color:${tema.claro}; display:flex; align-items:center; justify-content:center; font-weight:800; text-transform:uppercase; white-space:nowrap; }
#cham { height:${px(hC(f))}; text-align:center; font-weight:900; text-transform:uppercase; white-space:nowrap; line-height:${px(hC(f))}; }
#rodape { height:${px(hF)}; } .barras { margin:${px(1.6)} auto 0; width:62%; height:${px(3.6)}; background:repeating-linear-gradient(90deg, ${tema.escuro} 0 ${px(0.3)}, transparent ${px(0.3)} ${px(0.7)}, ${tema.escuro} ${px(0.7)} ${px(1.3)}, transparent ${px(1.3)} ${px(1.6)}); }
#maq { position:absolute; left:${px((W - pw) / 2 - 7)}; top:${px(slot)}; width:${px(pw + 14)}; height:${px(H - slot + 2)}; background:linear-gradient(rgb(64,64,64), rgb(30,30,30)); border-radius:${px(2)} ${px(2)} 0 0; box-shadow:0 ${px(-0.6)} ${px(3)} rgba(0,0,0,.6); }
#maq i { position:absolute; left:${px(5)}; right:${px(5)}; top:0; height:${px(1.1)}; background:rgb(8,8,8); border-radius:0 0 ${px(0.6)} ${px(0.6)}; }
#maq b { position:absolute; right:${px(6)}; top:${px(4)}; width:${px(1.2)}; height:${px(1.2)}; border-radius:50%; background:${tema.principal}; }`;
    const sai = (sel, alt, t, modo = "block") => `${mostra(sel, t, modo)} tl.fromTo("${sel}", {height:0}, {height:${U(alt)}, duration:0.36, ease:"steps(6)"}, ${t});`;
    anima = `${sai("#cabp", hT(f), 0.1)}
${fr.slice(0, -1).map((_, k) => sai(`#r${k}`, hR(f), em[k], "flex")).join("\n")}
${sai("#faixa", hB(f), em[n - 1])}
${chamada ? sai("#cham", hC(f), fecho) : ""}
${sai("#rodape", hF, +(chamada ? fecho + 0.5 : Math.min(duracao - 0.5, em[n - 1] + 0.6)).toFixed(2))}
tl.fromTo("#maq b", {opacity:1}, {opacity:0.25, duration:0.4, repeat:${Math.max(1, Math.floor(duracao / 0.4) - 1)}, yoyo:true, ease:"none"}, 0);`;
  } else if (cena === "linha") {
    const T = titulo ? encaixar(titulo, W * 0.66, 12, { max: 5.2, min: 2.8, entre: 1.08 }) : null;
    const topo = T ? Math.max(H * (deitado ? 0.24 : 0.17), 7 + T.linhas.length * T.tam * 1.08 + 8) : H * 0.11, pe = H * (chamada ? 0.88 : 0.9), sp = (pe - topo) / (n - 1), x0 = deitado ? W * 0.16 : 13, zig = Math.min(9, sp * 0.5);
    const P = fr.map((_, k) => ({ x: x0 + (k % 2 ? zig : 0), y: topo + k * sp }));
    const seg = P.slice(1).map((p, k) => Math.hypot(p.x - P[k].x, p.y - P[k].y)), total = seg.reduce((a, b) => a + b, 0);
    const frac = P.map((_, k) => seg.slice(0, k).reduce((a, b) => a + b, 0) / total), d = `M ${P.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" L ")}`;
    const lw = W - 7 - (x0 + zig + 6), E = fr.map((t, k) => encaixar(t, lw, Math.max(3, sp * 0.8), { alta: k === n - 1, max: Math.min(4.2, sp * 0.4), min: 2.2, entre: 1.12 }));
    const C = chamada ? encaixar(chamada, W - 16 - 14, 12, { alta: true, max: 8, min: 3, espaco: -0.01 }) : null;
    corpo = `<div id="mapa">${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : ""}<div id="selo"><i></i><b></b></div>
<svg id="rede" viewBox="0 0 ${W} ${H}"><path d="M ${W * 0.74} ${topo - 4} V ${H * 0.46} L ${W * 0.9} ${H * 0.6} V ${pe + 4} M ${W * 0.62} ${H * 0.52} L ${W * 0.74} ${H * 0.62} V ${pe + 4}" fill="none" stroke="${tema.cinza}" stroke-opacity=".22" stroke-width="1.1" stroke-linejoin="round"/>
<path d="${d}" fill="none" stroke="${tema.cinza}" stroke-opacity=".55" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>
<path id="ativa" d="${d}" fill="none" stroke="${tema.principal}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>
${P.map((p, k) => `<circle class="pt" id="pt${k}" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${k === n - 1 ? 2.3 : 1.6}" fill="${tema.claro}" stroke="${tema.cinza}" stroke-width="${k === n - 1 ? 0.9 : 0.6}"/>`).join("")}</svg>
${P.map((p, k) => `<div class="es${k === n - 1 ? " fim" : ""}" id="es${k}" data-conferir="estação${k + 1}" style="left:${px(x0 + zig + 5.5)};top:${px(p.y)};font-size:${px(E[k].tam)}">${ln(E[k])}</div>`).join("\n")}</div>
${C ? `<div id="chamada" data-conferir="chamada" data-pode-sobrepor><i></i><span style="font-size:${px(C.tam)}">${ln(C)}</span></div>` : ""}`;
    css = `#fundo { background:linear-gradient(rgba(0,0,0,.035) ${px(0.12)}, transparent ${px(0.12)}) 0 0 / ${px(4)} ${px(4)}, linear-gradient(90deg, rgba(0,0,0,.035) ${px(0.12)}, transparent ${px(0.12)}) 0 0 / ${px(4)} ${px(4)}, ${tema.claro}; }
#mapa { position:absolute; inset:0; } #rede { position:absolute; inset:0; width:100%; height:100%; }
#titulo { position:absolute; left:${px(7)}; top:${px(7)}; color:${tema.escuro}; font-weight:800; line-height:1.08; letter-spacing:-.01em; }
#selo { position:absolute; right:${px(7)}; top:${px(8)}; display:flex; align-items:center; gap:${px(1.2)}; } #selo i { width:${px(3.4)}; height:${px(3.4)}; border-radius:50%; background:${tema.principal}; } #selo b { width:${px(9)}; height:${px(1)}; border-radius:${px(1)}; background:${tema.escuro}; }
.es { position:absolute; transform:translateY(-50%); color:${tema.escuro}; font-weight:600; line-height:1.12; opacity:.34; } .es.fim { font-weight:900; text-transform:uppercase; }
#chamada { position:absolute; left:${px(8)}; width:${px(W - 16)}; top:${px(H * 0.4)}; min-height:${px(20)}; padding:${px(4)} ${px(5)}; display:none; align-items:center; gap:${px(3)}; background:${tema.escuro}; color:${tema.claro}; border-radius:${px(2)}; box-shadow:0 ${px(1.2)} ${px(4)} rgba(0,0,0,.35); font-weight:900; text-transform:uppercase; letter-spacing:-.01em; line-height:1; }
#chamada i { flex:none; width:${px(6)}; height:${px(6)}; border-radius:50%; background:${tema.principal}; }`;
    anima = `${P.map((_, k) => `${k ? `tl.to("#ativa", {strokeDashoffset:${(1000 * (1 - frac[k])).toFixed(1)}, duration:0.5, ease:"power2.inOut"}, ${(em[k] - 0.3).toFixed(2)});` : ""}
tl.to("#es${k}", {opacity:1, duration:0.25}, ${em[k]}); tl.to("#pt${k}", {attr:{stroke:"${k === n - 1 ? tema.principal : tema.escuro}"}, duration:0.2}, ${em[k]});`).join("\n")}
${C ? `tl.to("#mapa", {opacity:0.3, duration:0.3}, ${fecho}); ${mostra("#chamada", fecho, "flex")} ${entra("#chamada", fecho, "opacity:0, scale:0.92")}` : ""}`;
  } else if (cena === "planta") {
    const F = deitado ? { x: 8, y: 11, w: W * 0.56, h: H - 22 } : { x: 6, y: titulo ? H * 0.13 : H * 0.07, w: W - 12, h: Math.min(H * 0.54, (W - 12) * 1.2) };
    const Z = deitado ? { x: F.x + F.w + 8, y: H * 0.34, w: W - (F.x + F.w + 8) - 8, h: H * 0.42 } : { x: 8, y: F.y + F.h + 5, w: W - 16, h: H - (F.y + F.h + 5) - 10 };
    const TZ = deitado ? { x: Z.x, y: 12, w: Z.w, h: H * 0.2 } : { x: 6, y: 6, w: W - 12, h: F.y - 9 };
    const m = Math.min(F.w, F.h), R = m * 0.24, cx = F.x + F.w * 0.42, cy = F.y + F.h * 0.48, k7 = R * 0.72 * 0.707, rr = R * 0.09;
    const circ = (x, y, q) => `M ${(x - q).toFixed(2)} ${y.toFixed(2)} a ${q.toFixed(2)} ${q.toFixed(2)} 0 1 0 ${(2 * q).toFixed(2)} 0 a ${q.toFixed(2)} ${q.toFixed(2)} 0 1 0 ${(-2 * q).toFixed(2)} 0`;
    const ang = (a, q) => `${(cx + q * Math.cos(a * Math.PI / 180)).toFixed(2)} ${(cy + q * Math.sin(a * Math.PI / 180)).toFixed(2)}`;
    // Oito traços, um por frase: cada um desenha uma peça e ganha um número.
    const PECAS = [
      { d: circ(cx, cy, R), g: 0.4, n: [cx - R * 0.78, cy - R * 0.78] },
      { d: `M ${cx - R * 1.4} ${cy} H ${cx + R * 1.4} M ${cx} ${cy - R * 1.4} V ${cy + R * 1.4}`, g: 0.18, n: [cx - R * 1.4 - 2.4, cy] },
      { d: circ(cx, cy, R * 0.45), g: 0.4, n: [cx + R * 0.45 * 0.9, cy - R * 0.45 * 0.9] },
      { d: `M ${cx + R * 0.9} ${cy - R * 0.5} H ${cx + R * 2} V ${cy + R * 0.5} H ${cx + R * 0.9}`, g: 0.4, n: [cx + R * 2, cy - R * 0.5 - 2.6] },
      { d: `M ${ang(205, R * 1.25)} A ${R * 1.25} ${R * 1.25} 0 0 1 ${ang(335, R * 1.25)}`, g: 0.18, n: [cx, cy - R * 1.25 - 2.6] },
      { d: `M ${cx - R * 0.7} ${cy + R * 0.7} L ${cx - R * 1.3} ${cy + R * 1.3} H ${cx - R * 1.5}`, g: 0.18, n: [cx - R * 1.5 - 2.2, cy + R * 1.3] },
      { d: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => circ(cx + a * k7, cy + b * k7, rr)).join(" "), g: 0.3, n: [cx + k7 + 2.8, cy + k7 + 2.8] },
      { d: `M ${cx - R} ${cy + R * 1.6} H ${cx + R} M ${cx - R} ${cy + R * 1.48} V ${cy + R * 1.72} M ${cx + R} ${cy + R * 1.48} V ${cy + R * 1.72}`, g: 0.18, n: [cx + R + 2.8, cy + R * 1.6] },
    ].slice(0, n);
    const T = titulo ? encaixar(titulo, TZ.w, TZ.h, { alta: true, max: 3.4, min: 2.2, entre: 1.25, espaco: 0.1 }) : null;
    const E = fr.map((t) => encaixar(t, Z.w, Z.h, { max: 8, min: 3, entre: 1.08 }));
    const C = chamada ? encaixar(chamada, Z.w - 8, Z.h - 6, { alta: true, max: 7, min: 3 }) : null;
    corpo = `<div id="folha" style="${ret(F)}"><i></i></div>
<svg id="des" viewBox="0 0 ${W} ${H}">${PECAS.map((p, k) => `<path id="pc${k}" d="${p.d}" fill="none" stroke="${tema.claro}" stroke-width="${p.g}" stroke-linecap="round" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>`).join("")}
${PECAS.map((p, k) => `<g class="nm" id="nm${k}"><circle cx="${p.n[0].toFixed(2)}" cy="${p.n[1].toFixed(2)}" r="1.7" fill="${tema.claro}"/><text x="${p.n[0].toFixed(2)}" y="${(p.n[1] + 0.8).toFixed(2)}" text-anchor="middle" font-size="2.3" font-weight="800" fill="${tema.principal}">${k + 1}</text></g>`).join("")}</svg>
${T ? `<div id="titulo" data-conferir="titulo" style="left:${px(TZ.x)};top:${px(TZ.y)};width:${px(TZ.w)};font-size:${px(T.tam)}">${ln(T)}</div>` : ""}
${fr.map((_, k) => `<div class="cap" id="cap${k}" style="${ret(Z)}"><div class="tx" data-conferir="frase${k + 1}" style="font-size:${px(E[k].tam)}">${ln(E[k])}</div></div>`).join("\n")}
${C ? `<div class="cap" id="capc" style="${ret(Z)}"><div class="cx" data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</div></div>` : ""}`;
    css = `#fundo { background:linear-gradient(rgba(255,255,255,.2) ${px(0.14)}, transparent ${px(0.14)}) 0 0 / ${px(20)} ${px(20)}, linear-gradient(90deg, rgba(255,255,255,.2) ${px(0.14)}, transparent ${px(0.14)}) 0 0 / ${px(20)} ${px(20)}, linear-gradient(rgba(255,255,255,.1) ${px(0.1)}, transparent ${px(0.1)}) 0 0 / ${px(4)} ${px(4)}, linear-gradient(90deg, rgba(255,255,255,.1) ${px(0.1)}, transparent ${px(0.1)}) 0 0 / ${px(4)} ${px(4)}, radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.1), rgba(0,0,0,.28)), ${tema.principal}; }
#folha { position:absolute; border:${px(0.3)} solid ${tema.claro}; } #folha i { position:absolute; inset:${px(0.9)}; border:${px(0.12)} solid ${tema.claro}; opacity:.7; }
#des { position:absolute; inset:0; width:100%; height:100%; } .nm { opacity:0; }
#titulo { position:absolute; color:${tema.claro}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.1em; line-height:1.25; }
.cap { position:absolute; display:none; flex-direction:column; justify-content:center; align-items:center; text-align:center; }
.cap .tx { color:${tema.claro}; font-weight:800; line-height:1.08; text-shadow:0 ${px(0.3)} ${px(0.8)} rgba(0,0,0,.35); }
.cap .cx { background:${tema.claro}; color:${tema.principal}; font-weight:900; text-transform:uppercase; line-height:1; padding:${px(2.4)} ${px(4)}; border-radius:${px(1)}; }`;
    anima = `${fr.map((_, k) => `${risca(`#pc${k}`, em[k], 0.7)} tl.to("#nm${k}", {opacity:1, duration:0.2}, ${(em[k] + 0.5).toFixed(2)});
${mostra(`#cap${k}`, em[k], "flex")} ${entra(`#cap${k} .tx`, em[k])} ${k < n - 1 || C ? some(`#cap${k}`, ate[k]) : ""}`).join("\n")}
${C ? `${mostra("#capc", fecho, "flex")} ${entra("#capc .cx", fecho, "opacity:0, scale:0.9")}` : ""}`;
  } else if (cena === "ficcao") {
    const bw = Math.min(W - 16, 120), bh = deitado ? 14 : 18;
    const T = titulo ? encaixar(titulo, W - 24, 8, { alta: true, max: 3, min: 2, entre: 1.25, espaco: 0.12 }) : null;
    const topo = T ? 8 + T.linhas.length * T.tam * 1.25 + 4 : 9, R = Math.min(W * 0.33, H * 0.27, (H - topo - bh - 12) / 2.44);
    const cx = W / 2, cy = topo + (H - topo - 8 - (2.44 * R + 4 + bh)) * 0.4 + 1.22 * R, by = cy + 1.22 * R + 4;
    const num = fr.map((t, k) => (t.match(/\d[\d.,]*\d|\d/) || [String(k + 1).padStart(2, "0")])[0]);
    const tn = num.map((s) => Math.min(R * 0.46, (R * 1.15) / (largura(s) + 0.3)));
    const E = fr.map((t) => encaixar(t, bw - 8, bh - 4, { alta: true, max: 4.8, min: 2.2, entre: 1.15, espaco: 0.08 }));
    const C = chamada ? encaixar(chamada, bw - 8, bh - 4, { alta: true, max: 5.6, min: 2.6, espaco: 0.06 }) : null;
    const raio = (a, q) => `${(cx + q * Math.cos(a * Math.PI / 180)).toFixed(2)} ${(cy + q * Math.sin(a * Math.PI / 180)).toFixed(2)}`;
    corpo = `${cantos(tema.cinza)}<div id="brilho" style="left:${px(cx - R * 1.6)};top:${px(cy - R * 1.6)};width:${px(R * 3.2)};height:${px(R * 3.2)}"></div>
<svg id="aneis" viewBox="0 0 ${W} ${H}" fill="none" stroke="${tema.principal}"><circle cx="${cx}" cy="${cy}" r="${R}" stroke-width=".35"/><circle cx="${cx}" cy="${cy}" r="${R * 0.74}" stroke-width=".2" stroke-opacity=".5"/>
<circle id="anelA" cx="${cx}" cy="${cy}" r="${R * 0.88}" stroke-width="1.6" stroke-opacity=".7" stroke-dasharray="0.3 ${(R * 0.88 * Math.PI / 36 - 0.3).toFixed(3)}"/>
<circle id="anelB" cx="${cx}" cy="${cy}" r="${R * 1.12}" stroke-width=".5" stroke-dasharray="${(R * 1.12 * Math.PI * 0.3).toFixed(2)} ${(R * 1.12 * Math.PI * 0.2).toFixed(2)}"/>
<path d="${[0, 90, 180, 270].map((a) => `M ${raio(a, R * 1.03)} L ${raio(a, R * 1.2)}`).join(" ")}" stroke="${tema.claro}" stroke-width=".3"/></svg>
${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}"><i></i><span>${ln(T)}</span></div>` : ""}
${fr.map((_, k) => `<div class="nu" id="nu${k}" style="left:${px(cx - R * 0.66)};top:${px(cy - R * 0.33)};width:${px(R * 1.32)};height:${px(R * 0.66)}"><span data-conferir="número${k + 1}" style="font-size:${px(tn[k])}">${esc(num[k])}</span></div>
<div class="cxa" id="cx${k}" style="left:${px((W - bw) / 2)};top:${px(by)};width:${px(bw)};height:${px(bh)}"><span data-conferir="frase${k + 1}" style="font-size:${px(E[k].tam)}">${ln(E[k])}</span></div>`).join("\n")}
${C ? `<div class="cxa fim" id="cxc" style="left:${px((W - bw) / 2)};top:${px(by)};width:${px(bw)};height:${px(bh)}"><span data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</span></div>` : ""}`;
    css = `#fundo { background:${tema.escuro}; } #brilho { position:absolute; border-radius:50%; background:radial-gradient(circle, ${tema.principal}55 0%, ${tema.principal}18 45%, transparent 70%); }
#aneis { position:absolute; inset:0; width:100%; height:100%; }
#titulo { position:absolute; left:${px(9)}; top:${px(8)}; display:flex; align-items:flex-start; gap:${px(1.6)}; color:${tema.claro}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; line-height:1.25; } #titulo i { flex:none; margin-top:.25em; width:.7em; height:.7em; border-radius:50%; background:${tema.principal}; }
.nu { position:absolute; display:none; align-items:center; justify-content:center; background:rgba(8,8,8,.86); border:${px(0.3)} solid ${tema.principal}; border-radius:${px(1.6)}; color:${tema.claro}; font-weight:800; font-variant-numeric:tabular-nums; line-height:1; white-space:nowrap; }
.cxa { position:absolute; display:none; align-items:center; justify-content:center; text-align:center; border:${px(0.22)} solid ${tema.principal}; background:rgba(8,8,8,.6); color:${tema.claro}; font-weight:600; text-transform:uppercase; letter-spacing:.08em; line-height:1.15; }
.cxa.fim { background:${tema.principal}; color:${sobre}; font-weight:800; letter-spacing:.06em; }`;
    anima = `tl.to("#anelA", {rotation:120, svgOrigin:"${cx} ${cy}", duration:${duracao}, ease:"none"}, 0); tl.to("#anelB", {rotation:-80, svgOrigin:"${cx} ${cy}", duration:${duracao}, ease:"none"}, 0);
${fr.map((_, k) => `${mostra(`#nu${k}`, em[k], "flex")} ${entra(`#nu${k} span`, em[k], "opacity:0, scale:1.5", 0.25)} ${k < n - 1 ? some(`#nu${k}`, ate[k]) : ""}
${mostra(`#cx${k}`, em[k], "flex")} ${entra(`#cx${k} span`, em[k])} ${k < n - 1 || C ? some(`#cx${k}`, ate[k]) : ""}`).join("\n")}
${C ? `${mostra("#cxc", fecho, "flex")} ${entra("#cxc", fecho, "opacity:0, scale:0.92")}` : ""}`;
  } else if (cena === "diagrama") {
    const cols = deitado ? 4 : 2, vagas = [];
    for (let l = 0; vagas.length < n; l++) for (let c = 0; c < cols && vagas.length < n; c++) for (const lado of [0, 1]) if (vagas.length < n) vagas.push({ lado, l, c });
    const conta = (v) => vagas.filter((x) => x.lado === v.lado && x.l === v.l).length, filas = Math.max(...vagas.map((v) => v.l)) + 1;
    const passoX = (W - 12) / cols, nw = passoX - 4, ch = titulo ? (deitado ? 12 : 14) : 8, cwd = Math.min(W * 0.46, 50), cy = H * 0.5 - (chamada ? 4 : 0);
    const meio = cy - H * 0.09 - ch / 2 - 7, nh = Math.min(18, (meio - (filas - 1) * 5) / filas);
    const N = vagas.map((v) => ({ ...v, x: W / 2 + (v.c - (conta(v) - 1) / 2) * passoX, y: cy + (v.lado ? 1 : -1) * (ch / 2 + 7 + nh / 2 + v.l * (nh + 5)) }));
    // De onde sai a linha de cada caixa: do nó central, ou da caixa mais perto na fileira de antes.
    const origem = (v) => { if (!v.l) return { x: W / 2, y: cy }; const antes = N.filter((x) => x.lado === v.lado && x.l === v.l - 1); return antes.reduce((a, b) => (Math.abs(b.x - v.x) < Math.abs(a.x - v.x) ? b : a)); };
    const E = fr.map((t) => encaixar(t, nw - 4, nh - 3, { alta: true, max: 3.4, min: 1.8, entre: 1.15, espaco: 0.04 }));
    const T = titulo ? encaixar(titulo, cwd - 5, ch - 3, { alta: true, max: 3.6, min: 2, entre: 1.1, espaco: 0.03 }) : null;
    const C = chamada ? encaixar(chamada, W - 30, 7, { alta: true, max: 4.6, min: 2.6, espaco: 0.06 }) : null;
    corpo = `${cantos(tema.cinza)}<svg id="fios" viewBox="0 0 ${W} ${H}" fill="none" stroke="${tema.cinza}" stroke-width=".25">${N.map((v, k) => { const o = origem(v); return `<path id="fio${k}" d="M ${o.x.toFixed(2)} ${o.y.toFixed(2)} L ${v.x.toFixed(2)} ${v.y.toFixed(2)}" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>`; }).join("")}</svg>
${N.map((v, k) => `<div class="no" id="no${k}" data-conferir="caixa${k + 1}" style="left:${px(v.x - nw / 2)};top:${px(v.y - nh / 2)};width:${px(nw)};height:${px(nh)};font-size:${px(E[k].tam)}"><span>${ln(E[k])}</span></div>`).join("\n")}
<div id="centro" data-conferir="${T ? "titulo" : "centro"}" style="left:${px(W / 2 - (T ? cwd : ch) / 2)};top:${px(cy - ch / 2)};width:${px(T ? cwd : ch)};height:${px(ch)}${T ? `;font-size:${px(T.tam)}` : ""}">${T ? `<span>${ln(T)}</span>` : "<i></i>"}</div>
${C ? `<div id="chamada" data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</div>` : ""}`;
    css = `#fundo { background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,.05), rgba(0,0,0,0) 65%), ${tema.escuro}; } #fios { position:absolute; inset:0; width:100%; height:100%; }
.no { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; background:${tema.escuro}; border:${px(0.22)} solid ${tema.cinza}; color:${tema.claro}; font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.04em; line-height:1.15; opacity:0; }
#centro { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; background:${tema.principal}; color:${sobre}; font-weight:800; text-transform:uppercase; letter-spacing:.03em; line-height:1.1; } #centro i { width:34%; height:34%; background:${sobre}; transform:rotate(45deg); }
#chamada { position:absolute; left:50%; transform:translateX(-50%); bottom:${px(8)}; padding:${px(1.6)} ${px(4)}; background:${tema.principal}; color:${sobre}; font-weight:800; text-transform:uppercase; letter-spacing:.06em; line-height:1; white-space:nowrap; opacity:0; }`;
    anima = `tl.fromTo("#centro", {scale:0.6, opacity:0}, {scale:1, opacity:1, duration:0.35, ease:"back.out(1.6)"}, 0.1);
${N.map((_, k) => `${risca(`#fio${k}`, em[k], 0.35)} tl.fromTo("#no${k}", {opacity:0, scale:0.85}, {opacity:1, scale:1, duration:0.3, ease:"power3.out"}, ${(em[k] + 0.2).toFixed(2)});
tl.set("#no${k}", {borderColor:"${tema.claro}"}, ${(em[k] + 0.2).toFixed(2)}); ${k < n - 1 ? `tl.set("#no${k}", {borderColor:"${tema.cinza}"}, ${(ate[k] + 0.2).toFixed(2)});` : ""}`).join("\n")}
${C ? `tl.to("#chamada", {opacity:1, duration:0.3}, ${fecho});` : ""}`;
  } else if (cena === "agenda") {
    const colsA = deitado && n > 4 ? 2 : 1, filas = Math.ceil(n / colsA), topo = titulo ? 17 : 9, pe = chamada ? 19 : 8, vao = filas > 6 ? 1.4 : 2.4;
    const cw = (W - 14 - (colsA - 1) * 4) / colsA, chh = Math.min(22, (H - topo - pe - (filas - 1) * vao) / filas), y0 = topo + (H - topo - pe - (filas * chh + (filas - 1) * vao)) * 0.4;
    const lado = Math.min(16, chh - 2.2), E = fr.map((t) => encaixar(t, cw - lado - 10, chh - 2.4, { max: 5.2, min: 2.4, entre: 1.12 }));
    const T = titulo ? encaixar(titulo, W - 14, topo - 9, { alta: true, max: 2.8, min: 2, entre: 1.25, espaco: 0.12 }) : null;
    const C = chamada ? encaixar(chamada, W - 30, 7, { max: 5, min: 2.8 }) : null;
    corpo = `${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : ""}
${fr.map((_, k) => `<div class="ct${k === n - 1 ? " fim" : ""}" id="ct${k}" data-conferir="cartão${k + 1}" data-caixa="cartão ${k + 1}" style="left:${px(7 + Math.floor(k / filas) * (cw + 4))};top:${px(y0 + (k % filas) * (chh + vao))};width:${px(cw)};height:${px(chh)}"><div class="bl" style="width:${px(lado)};height:${px(lado)};font-size:${px(lado * 0.56)}">${k + 1}</div><div class="tx" style="font-size:${px(E[k].tam)}">${ln(E[k])}</div></div>`).join("\n")}
${C ? `<div id="chamada" data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</div>` : ""}`;
    css = `#fundo { background:linear-gradient(rgba(0,0,0,.05), rgba(0,0,0,.05)), ${tema.claro}; }
#titulo { position:absolute; left:${px(7)}; top:${px(7)}; color:rgb(95,95,95); font-family:${MONO}; font-weight:600; text-transform:uppercase; letter-spacing:.12em; line-height:1.25; }
.ct { position:absolute; display:flex; align-items:center; gap:${px(3)}; padding:0 ${px(3)} 0 ${px(2)}; background:rgba(255,255,255,.82); border-radius:${px(2.6)}; box-shadow:0 ${px(0.5)} ${px(2.2)} rgba(0,0,0,.1); opacity:0; }
.ct .bl { flex:none; display:flex; align-items:center; justify-content:center; background:${tema.escuro}; color:${tema.claro}; border-radius:${px(1.8)}; font-weight:800; line-height:1; }
.ct.fim .bl { background:${tema.principal}; color:${sobre}; } .ct .tx { color:${tema.escuro}; font-weight:700; line-height:1.12; letter-spacing:-.01em; }
#chamada { position:absolute; left:50%; transform:translateX(-50%); bottom:${px(7)}; padding:${px(1.8)} ${px(4.4)}; border-radius:${px(5)}; background:${tema.principal}; color:${sobre}; font-weight:800; line-height:1; white-space:nowrap; opacity:0; }`;
    anima = `${fr.map((_, k) => `tl.fromTo("#ct${k}", {opacity:0, y:${U(3)}}, {opacity:1, y:0, duration:0.35, ease:"power3.out"}, ${em[k]});
${k < n - 1 ? `tl.to("#ct${k} .bl", {backgroundColor:"${tema.cinza}", duration:0.3}, ${ate[k]}); tl.to("#ct${k} .tx", {opacity:0.55, duration:0.3}, ${ate[k]});` : ""}`).join("\n")}
${C ? `tl.to("#chamada", {opacity:1, duration:0.3}, ${fecho});` : ""}`;
  } else if (cena === "antigo") {
    const J = deitado ? { x: 8, y: H * 0.14, w: W * 0.5, h: H * 0.72 } : { x: 6, y: H * 0.37, w: W - 12, h: Math.min(H * 0.44, (W - 12) * 0.95) };
    const TZ = deitado ? { x: J.x + J.w + 7, y: H * 0.15, w: W - (J.x + J.w + 7) - 7, h: H * 0.13 } : { x: 8, y: H * 0.06, w: W - 16, h: H * 0.085 };
    const WZ = deitado ? { x: TZ.x, y: H * 0.33, w: TZ.w, h: H * 0.42 } : { x: 7, y: H * 0.165, w: W - 14, h: H * 0.175 };
    const telas = [...fr, ...(chamada ? [chamada] : [])], E = telas.map((t) => encaixar(t, WZ.w * 0.9, WZ.h * 0.8, { alta: true, max: 13, min: 3.6, entre: 1, fator: 1.08 }));
    const T = titulo ? encaixar(titulo, TZ.w, TZ.h, { max: 4, min: 2.4, entre: 1.15 }) : null;
    const TRACOS = [["M 20 50 a 30 30 0 1 0 60 0 a 30 30 0 1 0 -60 0", tema.principal], ["M 10 50 H 90 M 50 10 V 90", tema.escuro], ["M 20 20 H 80 V 80 H 20 Z", tema.secundaria], ["M 20 80 L 80 20", tema.escuro],
      ["M 35 50 a 15 15 0 1 0 30 0 a 15 15 0 1 0 -30 0", tema.principal], ["M 20 80 A 60 60 0 0 1 80 20", tema.secundaria], ["M 74 20 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0", tema.principal], ["M 46 50 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0 M 20 20 L 80 80", tema.escuro]].slice(0, n);
    corpo = `<div class="nv" style="left:${px(W * 0.08)};top:${px(H * 0.035)};width:${px(W * 0.34)};height:${px(5)}"></div><div class="nv" style="left:${px(W * 0.6)};top:${px(H * 0.12)};width:${px(W * 0.3)};height:${px(4)}"></div>
<div id="colina"></div>
${T ? `<div id="titulo" data-conferir="titulo" style="${ret(TZ)};font-size:${px(T.tam)}"><span>${ln(T)}</span></div>` : ""}
${telas.map((_, j) => `<div class="wz" id="wz${j}" style="${ret(WZ)}"><div class="wa v${j % 2}" data-conferir="${j < n ? `frase${j + 1}` : "chamada"}" style="font-size:${px(E[j].tam)}">${ln(E[j])}</div></div>`).join("\n")}
<div id="janela" data-conferir="janela" style="${ret(J)}"><div class="bar"><span class="ps">${fr.map((_, k) => `<b id="ps${k}">Passo ${k + 1} de ${n}</b>`).join("")}</span><i></i><i></i><i></i></div>
<div class="tela"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" fill="none" stroke-width="1.3" stroke-linecap="round">${TRACOS.map(([d, cor], k) => `<path id="tc${k}" d="${d}" stroke="${cor}" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>`).join("")}</svg></div>
<div class="pe">${fr.map((_, k) => `<i id="sg${k}"></i>`).join("")}</div></div>`;
    css = `#fundo { background:linear-gradient(${tema.principal} 0%, ${tema.principal}cc 30%, ${tema.claro} 82%); }
.nv { position:absolute; border-radius:50%; background:rgba(255,255,255,.75); filter:blur(${px(1.2)}); }
#colina { position:absolute; left:-25%; width:150%; top:${px(H * 0.7)}; height:${px(H * 0.7)}; border-radius:50%; background:radial-gradient(ellipse at 40% 0%, rgba(255,255,255,.28), rgba(0,0,0,.18) 70%), ${tema.secundaria}; }
#titulo { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; color:${tema.claro}; font-weight:700; line-height:1.15; text-shadow:0 ${px(0.25)} ${px(0.5)} rgba(0,0,0,.7), 0 0 ${px(0.3)} rgba(0,0,0,.8); }
.wz { position:absolute; display:none; align-items:center; justify-content:center; text-align:center; }
.wa { font-weight:900; text-transform:uppercase; line-height:1; letter-spacing:-.01em; transform:skewX(-8deg) scaleY(1.12); -webkit-background-clip:text; background-clip:text; color:transparent; filter:drop-shadow(${px(0.45)} ${px(0.45)} 0 ${tema.escuro}) drop-shadow(0 0 ${px(0.7)} rgba(0,0,0,.45)); }
.wa.v0 { background-image:linear-gradient(180deg, ${tema.claro} 15%, ${tema.secundaria} 85%); } .wa.v1 { background-image:linear-gradient(180deg, ${tema.claro} 30%, rgb(165,165,165) 100%); }
#janela { position:absolute; display:flex; flex-direction:column; background:rgb(206,206,206); border:${px(0.35)} solid; border-color:rgb(250,250,250) rgb(90,90,90) rgb(90,90,90) rgb(250,250,250); box-shadow:${px(0.6)} ${px(0.8)} 0 rgba(0,0,0,.35); padding:${px(0.5)}; }
.bar { flex:none; height:${px(5)}; display:flex; align-items:center; gap:${px(0.6)}; padding:0 ${px(0.8)} 0 ${px(1.4)}; background:linear-gradient(90deg, ${tema.principal}, ${tema.escuro}); color:${tema.claro}; font-weight:700; font-size:${px(2.6)}; }
.bar .ps { flex:1; white-space:nowrap; } .bar b { display:none; font-weight:700; } .bar i { flex:none; width:${px(3.2)}; height:${px(3.2)}; background:rgb(206,206,206); border:${px(0.25)} solid; border-color:rgb(250,250,250) rgb(90,90,90) rgb(90,90,90) rgb(250,250,250); }
.tela { flex:1; min-height:0; margin:${px(0.6)} 0; background:linear-gradient(rgba(0,0,0,.08) ${px(0.12)}, transparent ${px(0.12)}) 0 0 / ${px(4)} ${px(4)}, linear-gradient(90deg, rgba(0,0,0,.08) ${px(0.12)}, transparent ${px(0.12)}) 0 0 / ${px(4)} ${px(4)}, rgb(255,255,255); border:${px(0.25)} solid; border-color:rgb(90,90,90) rgb(250,250,250) rgb(250,250,250) rgb(90,90,90); }
.tela svg { display:block; width:100%; height:100%; }
.pe { flex:none; height:${px(3.6)}; display:flex; align-items:center; gap:${px(0.5)}; padding:0 ${px(0.8)}; } .pe i { width:${px(2.4)}; height:${px(2)}; background:rgb(160,160,160); }`;
    anima = `${telas.map((_, j) => { const t = j < n ? em[j] : fecho; return `${mostra(`#wz${j}`, t, "flex")} tl.fromTo("#wz${j}", {opacity:0, scale:0.8}, {opacity:1, scale:1, duration:0.3, ease:"back.out(1.6)"}, ${t}); ${j < telas.length - 1 ? some(`#wz${j}`, j < n ? ate[j] : duracao) : ""}`; }).join("\n")}
${fr.map((_, k) => `${mostra(`#ps${k}`, em[k], "inline")} ${k < n - 1 ? some(`#ps${k}`, ate[k]) : ""} ${risca(`#tc${k}`, em[k] + 0.15, 0.9)} tl.set("#sg${k}", {backgroundColor:"${tema.principal}"}, ${em[k]});`).join("\n")}`;
  } else {
    const fx = deitado ? 10 : 7, fy = deitado ? H * 0.14 : H * 0.07, baixo = chamada ? 24 : 9;
    const ph = deitado ? H * 0.6 : Math.max(22, Math.min(58, H * 0.3, H - fy - 7 - (n - 1) * 6.4 - baixo)), pwd = ph * 0.5;
    const G = deitado ? { x: fx + pwd + 8, y: fy + 3, w: W * 0.28, h: H * 0.44 } : { x: fx + pwd + 6, y: fy, w: W - (fx + pwd + 6) - 7, h: ph };
    const temT = !!titulo, GZ = { x: G.x, y: G.y + (temT ? 9 : 0), w: G.w, h: G.h - (temT ? 9 : 0) - 2 };
    const S = deitado ? { x: G.x + G.w + 8, y: H * 0.12, w: W - (G.x + G.w + 8) - 8, h: H * 0.78 } : { x: 9, y: fy + ph + 7, w: W - 18, h: H - (fy + ph + 7) - baixo };
    const B = deitado ? { x: G.x, y: H - 27, w: G.w, h: 15 } : { x: 12, y: H - 21, w: W - 24, h: 13 };
    const T = temT ? encaixar(titulo, G.w - 3, 7.5, { alta: true, max: 2.8, min: 1.9, entre: 1.2, espaco: 0.06 }) : null;
    const Gt = encaixar(fr[0], GZ.w - 2, GZ.h, { alta: true, max: 30, min: 3, entre: 0.98, espaco: 0.03, fator: 1.06 });
    const resto = fr.slice(1), mN = resto.length, cada = S.h / mN, vao = Math.min(2.4, cada * 0.22);
    const ts = resto.map((t) => Math.min(7, (S.w - 6) / (largura(t, true) * 1.02 + 1.7), (cada - vao) / 1.8)), hs = ts.map((s) => s * 1.8);
    const tot = hs.reduce((a, b) => a + b, 0) + (mN - 1) * vao; let yy = S.y + (S.h - tot) * 0.3;
    const C = chamada ? encaixar(chamada, B.w - 8, B.h - 5, { alta: true, max: 6.4, min: 2.8 }) : null;
    corpo = `<div id="fone" style="left:${px(fx)};top:${px(fy)};width:${px(pwd)};height:${px(ph)}"><div class="vd"><i class="a"></i><i class="b"></i><i class="c"></i><i class="c2"></i><i class="d"></i></div></div>
${T ? `<div id="titulo" data-conferir="titulo" style="left:${px(G.x)};top:${px(G.y)};width:${px(G.w)};font-size:${px(T.tam)}"><i></i><span>${ln(T)}</span></div>` : ""}
<div id="giga" style="${ret(GZ)}"><div class="tx" data-conferir="frase1" style="font-size:${px(Gt.tam)}">${ln(Gt)}</div></div>
${resto.map((t, k) => { const y = yy; yy += hs[k] + vao; return `<div class="ad" style="left:${px(S.x)};top:${px(y)};width:${px(S.w)};height:${px(hs[k])}"><span class="et e${k % 3}${largura(t, true) * ts[k] < S.w * 0.55 ? " gira" : ""}" id="et${k}" data-conferir="frase${k + 2}" style="font-size:${px(ts[k])}">${esc(t)}</span></div>`; }).join("\n")}
${C ? `<div id="balao" data-conferir="chamada" style="${ret(B)};font-size:${px(C.tam)}"><span>${ln(C)}</span></div>` : ""}`;
    css = `#fundo { background:radial-gradient(ellipse at 30% 20%, rgba(255,255,255,.12), rgba(0,0,0,0) 60%), linear-gradient(rgba(255,255,255,.06), rgba(255,255,255,.06)), ${tema.escuro}; }
#fone { position:absolute; background:${tema.escuro}; border:${px(1)} solid ${tema.claro}; border-radius:${px(4.4)}; transform:rotate(-4deg); box-shadow:${px(0.8)} ${px(1)} 0 rgba(0,0,0,.4); padding:${px(1.1)}; }
.vd { position:relative; width:100%; height:100%; border-radius:${px(2.8)}; background:${tema.claro}; overflow:hidden; } .vd i { position:absolute; left:10%; border-radius:${px(0.8)}; }
.vd .a { top:9%; width:46%; height:5%; background:${tema.escuro}; } .vd .b { top:19%; width:80%; height:26%; background:${tema.principal}; } .vd .c { top:50%; width:80%; height:4%; background:rgb(190,190,190); } .vd .c2 { top:58%; width:56%; height:4%; background:rgb(190,190,190); } .vd .d { top:72%; left:38%; width:24%; aspect-ratio:1; border-radius:50%; background:${tema.escuro}; }
#titulo { position:absolute; display:flex; align-items:flex-start; gap:${px(1.2)}; color:${tema.claro}; font-weight:700; text-transform:uppercase; letter-spacing:.06em; line-height:1.2; } #titulo i { flex:none; margin-top:.2em; width:.8em; height:.8em; background:${tema.principal}; }
#giga { position:absolute; display:flex; align-items:center; } #giga .tx { color:${tema.principal}; font-weight:900; text-transform:uppercase; line-height:.98; letter-spacing:.03em; -webkit-text-stroke:.16em ${tema.claro}; paint-order:stroke fill; filter:drop-shadow(${px(0.5)} ${px(0.7)} 0 rgba(0,0,0,.4)); }
.ad { position:absolute; display:flex; align-items:center; justify-content:center; }
.et { display:inline-block; padding:.32em .7em; border:${px(0.6)} solid ${tema.claro}; border-radius:.5em; font-weight:900; text-transform:uppercase; line-height:1; white-space:nowrap; box-shadow:${px(0.5)} ${px(0.6)} 0 rgba(0,0,0,.35); }
.et.e0 { background:${tema.escuro}; color:${tema.claro}; } .et.e1 { background:${tema.principal}; color:${sobre}; } .et.e2 { background:${tema.claro}; color:${tema.escuro}; border-color:${tema.escuro}; } .et.e1.gira { rotate:-2deg; } .et.e2.gira { rotate:1.5deg; }
#balao { position:absolute; display:flex; align-items:center; justify-content:center; text-align:center; background:${tema.escuro}; border:${px(0.7)} solid ${tema.claro}; border-radius:${px(2.6)}; color:${tema.principal}; font-weight:900; text-transform:uppercase; line-height:1; opacity:0; }
#balao::after { content:""; position:absolute; left:16%; bottom:${px(-2.3)}; width:${px(3.2)}; height:${px(3.2)}; background:${tema.escuro}; border:solid ${tema.claro}; border-width:0 ${px(0.7)} ${px(0.7)} 0; transform:rotate(45deg); }`;
    anima = `tl.fromTo("#fone", {x:${-U(30)}, rotation:-14, opacity:0}, {x:0, rotation:-4, opacity:1, duration:0.45, ease:"back.out(1.4)"}, 0.05);
tl.fromTo("#giga .tx", {scale:0.4, opacity:0}, {scale:1, opacity:1, duration:0.4, ease:"back.out(1.8)"}, ${em[0]});
${resto.map((_, k) => `tl.fromTo("#et${k}", {scale:0, opacity:0}, {scale:1, opacity:1, duration:0.32, ease:"back.out(2)"}, ${em[k + 1]});`).join("\n")}
${C ? `tl.fromTo("#balao", {scale:0.5, opacity:0}, {scale:1, opacity:1, duration:0.35, ease:"back.out(1.8)"}, ${fecho});` : ""}`;
    css += `\n.et { opacity:0; } #giga .tx { opacity:0; }`;
  }

  const estilo = `#fundo { position:absolute; inset:0; }
#cantos { position:absolute; inset:0; } #cantos i { position:absolute; width:${px(2.4)}; height:${px(2.4)}; border:0 solid currentColor; }
.ln { display:block; white-space:nowrap; }
${css}`;
  const html = moldura({ r, tema, duracao, estilo, corpo: `${gravacao(g, "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover")}<div id="fundo"></div>${corpo}`, animacao: anima });
  const instantes = [...em.map((t, k) => +Math.min(ate[k] - 0.05, t + 1.3).toFixed(2)), ...(chamada ? [+Math.min(duracao - 0.05, fecho + 1.3).toFixed(2)] : [])];
  return { html, duracao, instantes };
}

// O exemplo que vira a demonstração.
export const demo = { titulo: "Antes de publicar", chamada: "Comente ROTEIRO", frases: [{ texto: "12 ideias no papel" }, { texto: "Abra pela dor" }, { texto: "Corte o que sobra" }, { texto: "Peça uma ação" }] };
// O exemplo de aperto: oito frases no limite de letras, com palavras compridas. Se isto cabe, o dado de verdade cabe.
export const aperto = { titulo: "Responsabilização do fornecedor nacional", chamada: "Comente INTERNACIONALIZA",
  frases: ["Responsabilização do fornecedor", "Internacionalização da marca já", "Sustentabilidade de toda cadeia", "Desenvolvimento profissional bom",
    "Acompanhamento de cada resultado", "Compartilhamento livre dos dados", "Reposicionamento de toda empresa", "Transformação bem planejada hoje"].map((texto) => ({ texto: texto.slice(0, 32) })) };
