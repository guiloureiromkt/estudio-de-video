// Roteiro "colagem": recortes em retícula, papel e traço à mão. Uma frase por vez. Não precisa de gravação.
// dados: { frases: [{texto, em?}], titulo, chamada, numero, apoio: [{arquivo}], gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "revista" | "conta" | "nanquim" | "cartaz" }
//   revista: uma figura recortada em retícula sobre papel, um círculo de cor atrás e a frase em letras de bilhete de revista.
//   conta:   objeto recortado em retícula, frase enorme e um número que conta junto com a última frase; o fundo alterna três cores.
//   nanquim: traço de nanquim que se desenha sobre o papel, mancha de aquarela e letra de quadrinho.
//   cartaz:  fundo com raios, um selo dentado, o título grande, cada frase numa faixa, um pacote desenhado; a chamada fecha numa faixa de cor.
// As texturas (papel, figura, moeda, mancha) vêm de public/texturas, em tons de cinza: a cor entra aqui, pelo tema.
import { arquivoDeApoio, esc, gravacao, letra, moldura } from "../base.mjs";
import { encaixar, largura, luz } from "./letra.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 2 a 8, até 28 letras cada. titulo (até 40 letras) e chamada (até 24): os do pedido, quando houver.
numero (só no recorte que conta): o número do pedido, até 12 letras, como "+120 mil" ou "R$ 1.250". Ele conta de zero até o valor junto com a última frase,
então a última frase é a que diz o que o número mede ("passos no mês").
apoio (só no recorte de revista): se o pedido trouxer uma imagem para recortar, uma entrada com "arquivo" (apoio/nome.jpg). Sem ela, entra a figura do estilo.
No cartaz de oferta o título é o nome do que se oferece e cada frase é uma vantagem.
Sem narração, não preencha "em": cada frase fica 2,2 segundos na tela. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const CENAS = ["revista", "conta", "nanquim", "cartaz"];

// Os desenhos de nanquim, num quadro de 100 por 100: um por frase, na ordem.
const DESENHOS = [
  "M50 88 C28 88 22 66 34 50 C38 60 44 58 42 46 C40 30 52 20 54 10 C72 28 80 48 74 66 C70 82 60 88 50 88 Z M50 82 C42 80 40 70 46 62 C50 68 56 64 54 56 C62 64 62 78 50 82",
  "M24 68 C10 68 8 50 22 48 C20 32 42 26 48 40 C56 28 78 34 74 50 C90 50 92 68 76 68 Z",
  "M38 58 C26 48 26 26 50 22 C74 26 74 48 62 58 L60 70 H40 Z M42 77 H58 M44 84 H56 M50 10 V15 M22 22 L26 26 M78 22 L74 26",
  "M16 82 C40 78 58 60 72 26 M72 26 L52 36 M72 26 L80 48",
  "M50 84 C20 62 14 42 28 30 C38 22 48 28 50 38 C52 28 62 22 72 30 C86 42 80 62 50 84 Z",
  "M50 50 C54 46 60 50 58 56 C56 64 44 64 40 56 C34 44 46 32 58 34 C74 38 78 58 68 70 C54 84 30 78 24 60",
  "M50 14 A36 36 0 1 0 50.1 14 M32 52 L46 66 L70 38",
  "M50 12 L60 38 L88 38 L66 56 L74 84 L50 68 L26 84 L34 56 L12 38 L40 38 Z",
];
const ESTOURO = `M${Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * 2 * Math.PI, q = k % 2 ? 31 : 46 + (k % 4 ? 0 : 4); return `${(50 + q * Math.cos(a)).toFixed(1)} ${(50 + q * Math.sin(a)).toFixed(1)}`; }).join(" L")} Z`;

// O número que conta: separa o que vem antes e depois, e devolve os passos de zero até o valor, escritos do jeito do original.
function passosDoNumero(texto, quantos = 12) {
  const m = String(texto).match(/\d[\d.,]*\d|\d/);
  if (!m) throw new Error(`o número que conta precisa ter um número: "${texto}"`);
  const antes = texto.slice(0, m.index), depois = texto.slice(m.index + m[0].length), casas = (m[0].split(",")[1] || "").length, milhar = /\.\d{3}/.test(m[0]);
  const valor = parseFloat(m[0].replace(/\./g, "").replace(",", "."));
  const escreve = (v) => `${antes}${v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: milhar })}${depois}`;
  return Array.from({ length: quantos }, (_, k) => { const p = (k + 1) / quantos; return k === quantos - 1 ? String(texto) : escreve(valor * (1 - (1 - p) ** 3)); });
}

export function montar({ r, tema, pele, dados }) {
  const cena = pele.cena;
  if (!CENAS.includes(cena)) throw new Error(`o roteiro colagem não conhece a cena "${cena}"`);
  if (!Array.isArray(dados.frases) || dados.frases.length < 2 || dados.frases.length > 8) throw new Error("o roteiro colagem pede de 2 a 8 frases");
  dados.frases.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 28) throw new Error(`a frase ${k + 1} tem mais de 28 letras: "${f.texto}"`); });
  if (dados.titulo && String(dados.titulo).length > 40) throw new Error("o título tem mais de 40 letras");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  if (dados.numero && cena !== "conta") throw new Error("o número que conta só existe no estilo recorte que conta");
  if (dados.numero && String(dados.numero).length > 12) throw new Error("o número que conta tem mais de 12 letras");
  if ((dados.apoio || []).length && cena !== "revista") throw new Error("a imagem para recortar só existe no estilo recorte de revista");
  if ((dados.apoio || []).length > 1) throw new Error("o recorte de revista usa uma imagem só");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");
  const fr = dados.frases.map((f) => String(f.texto).trim()), n = fr.length, titulo = dados.titulo ? String(dados.titulo).trim() : "", chamada = dados.chamada ? String(dados.chamada).trim() : "";
  const numero = dados.numero ? String(dados.numero).trim() : "", passos = numero ? passosDoNumero(numero) : null;
  const foto = (dados.apoio || [])[0] ? arquivoDeApoio(dados.apoio[0], 0) : null;

  // O tempo: a cena abre, cada frase fica na tela até a próxima, e a chamada fecha.
  const em = dados.frases.map((f, k) => typeof f.em === "number" ? f.em : +(0.8 + k * 2.2).toFixed(2));
  const duracao = g ? g.duracao : +(0.8 + n * 2.2 + (chamada ? 2.0 : 0.4)).toFixed(2);
  const fecho = chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.4 : 0.3) || t > fecho - 0.4) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,4 segundo, e a primeira entra depois de 0,3`); });
  const ate = em.map((t, k) => (k < n - 1 ? em[k + 1] : fecho));

  const sobre = (cor) => (luz(cor) > 0.45 ? tema.escuro : tema.claro);   // a tinta que se lê em cima de uma cor
  const U = (v) => +(v * u).toFixed(1);
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;
  const ln = (o) => o.linhas.map((l) => `<span class="ln">${esc(l)}</span>`).join("");
  const mostra = (sel, t, modo = "flex") => `tl.set("${sel}", {display:"${modo}"}, ${t});`;
  const some = (sel, t) => `tl.set("${sel}", {display:"none"}, ${t});`;
  const texturas = ["papel.jpg"];
  let corpo = "", css = "", anima = "";

  if (cena === "revista") {
    if (!foto) texturas.push("figura.png");
    const D = deitado ? H * 0.7 : Math.min(W * 0.8, H * 0.46), cx = deitado ? W * 0.3 : W / 2, cy = deitado ? H * 0.52 : H * 0.5;
    const ft = cy - D * (foto ? 0.4 : 0.56), fh = H - ft, fw = foto ? Math.min(fh * 0.8, D * 0.86) : fh * 0.8, boca = foto ? cy + D * 0.1 : ft + fh * 0.49;
    const Z = deitado ? { x: W * 0.56, y: H * 0.34, w: W * 0.38, h: H * 0.34 } : { x: 6, y: boca - 15, w: W - 12, h: 30 };
    const TZ = deitado ? { x: W * 0.56, y: H * 0.11, w: W * 0.38, h: H * 0.16 } : { x: 8, y: H * 0.055, w: W - 16, h: Math.min(15, ft - H * 0.055 - 2) };
    const T = titulo ? encaixar(titulo, TZ.w - 6, TZ.h - 3, { alta: true, max: 6.4, min: 2.6, entre: 1.05, espaco: 0.01 }) : null;
    // As letras de bilhete: cada letra num quadradinho; as palavras não se partem; acha o maior quadradinho que cabe.
    const larg = (c) => (/[iIl1.,:;!'|íÍ]/.test(c) ? 0.56 : /[mwMW@%]/.test(c) ? 1.08 : 0.84);
    const bilhete = (texto) => { const palavras = texto.toUpperCase().split(/\s+/);
      for (let s = 13; s >= 2.4; s -= 0.2) { const linhas = []; let atual = [], lw = 0, ok = true;
        for (const p of palavras) { const pw = [...p].reduce((t, c) => t + larg(c), 0) * s; if (pw > Z.w - 0.8 * s) { ok = false; break; }
          if (atual.length && lw + 0.5 * s + pw > Z.w - 0.8 * s) { linhas.push(atual); atual = []; lw = 0; }
          lw += (atual.length ? 0.5 * s : 0) + pw; atual.push(p); }
        if (ok && (linhas.length + 1) * s * 1.44 <= Z.h) return { s, linhas: [...linhas, atual] }; }
      return { s: 2.4, linhas: palavras.map((p) => [p]) }; };
    const GIRO = [-4, 3, -2, 5, 0, -3, 2], DESCE = [0, 0.06, -0.05, 0.03, -0.02];
    const frase = (texto, k) => { const b = bilhete(texto); let i = 0;
      return `<div class="fr" id="f${k}" data-conferir="frase${k + 1}" style="${ret(Z)}">${b.linhas.map((L) => `<div class="lb" style="gap:${px(0.5 * b.s)};margin:${px(0.1 * b.s)} 0">${L.map((p) => `<span class="pl">${[...p].map((c) => { const j = i++;
        return `<i class="q q${(j * 7 + k * 3) % 4}" style="width:${px(larg(c) * b.s)};height:${px(1.14 * b.s)};font-size:${px(0.86 * b.s)};transform:translateY(${(DESCE[j % 5] * b.s * u).toFixed(1)}px) rotate(${GIRO[(j + k) % 7]}deg)">${esc(c)}</i>`; }).join("")}</span>`).join("")}</div>`).join("")}</div>`; };
    const C = chamada ? encaixar(chamada, W * 0.86, 9, { alta: true, max: 8.4, min: 2.8, espaco: 0.01 }) : null;
    const TORTO = "polygon(2% 3%, 30% 0%, 62% 2%, 97% 1%, 100% 34%, 98% 68%, 100% 100%, 0% 100%, 2% 64%, 0% 30%)";
    corpo = `<div id="bola" style="left:${px(cx - D / 2)};top:${px(cy - D / 2)};width:${px(D)};height:${px(D)}"></div>
<div id="fig" style="left:${px(cx - fw / 2)};top:${px(ft)};width:${px(fw)};height:${px(fh)}">${foto ? `<div class="borda" style="clip-path:${TORTO}"><div class="foto" style="clip-path:${TORTO}"><img src="${foto}" alt=""></div></div>` : `<img src="assets/figura.png" alt="">`}</div>
<div class="papel"></div>
${T ? `<div id="titulo" data-conferir="titulo" style="left:${px(TZ.x)};top:${px(TZ.y)};max-width:${px(TZ.w)};font-size:${px(T.tam)}">${ln(T)}</div>` : ""}
${fr.map(frase).join("\n")}
${C ? `<div id="tarja" style="top:${px(deitado ? H * 0.62 : boca - 8)}"><span data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</span></div><div id="tarja2" style="top:${px((deitado ? H * 0.62 : boca - 8) + 19)}"></div>` : ""}`;
    css = `#fundo { background:linear-gradient(rgba(0,0,0,.1), rgba(0,0,0,.1)), ${tema.claro}; }
#bola { position:absolute; border-radius:50%; background:${tema.principal}; }
#fig { position:absolute; filter:drop-shadow(${px(0.6)} ${px(0.8)} ${px(0.8)} rgba(0,0,0,.4)); } #fig img { display:block; width:100%; height:100%; object-fit:cover; }
#fig .borda { width:100%; height:100%; background:rgb(250,250,250); padding:${px(1.1)}; } #fig .foto { position:relative; width:100%; height:100%; overflow:hidden; } #fig .foto img { filter:grayscale(1) contrast(1.35); }
#fig .foto::after { content:""; position:absolute; inset:0; background:radial-gradient(circle, rgba(0,0,0,.55) 30%, transparent 34%) 0 0 / ${px(0.9)} ${px(0.9)}; mix-blend-mode:multiply; opacity:.55; }
#titulo { position:absolute; padding:${px(1.2)} ${px(2.6)}; background:rgb(238,238,238); color:${tema.escuro}; font-weight:800; text-transform:uppercase; letter-spacing:.01em; line-height:1.05; transform:rotate(-2deg); box-shadow:${px(0.3)} ${px(0.5)} ${px(0.6)} rgba(0,0,0,.35); clip-path:polygon(0 6%, 4% 0, 97% 3%, 100% 12%, 99% 94%, 96% 100%, 3% 97%, 0 90%); }
.fr { position:absolute; display:none; flex-direction:column; align-items:center; justify-content:center; }
.lb { display:flex; justify-content:center; } .pl { display:flex; }
.q { display:flex; align-items:center; justify-content:center; font-style:normal; font-weight:900; line-height:1; box-shadow:${px(0.15)} ${px(0.3)} ${px(0.3)} rgba(0,0,0,.4); }
.q0 { background:rgb(245,245,245); color:${tema.escuro}; } .q1 { background:${tema.escuro}; color:${tema.claro}; font-family:${letra(tema, true)}; } .q2 { background:${tema.principal}; color:${sobre(tema.principal)}; } .q3 { background:rgb(205,205,205); color:${tema.escuro}; font-family:${letra(tema, true)}; font-style:italic; }
#tarja, #tarja2 { position:absolute; left:-15%; width:130%; transform:rotate(-7deg); display:none; }
#tarja { height:${px(17)}; align-items:center; justify-content:center; background:${tema.escuro}; color:${tema.claro}; font-weight:900; text-transform:uppercase; line-height:1; text-align:center; box-shadow:0 ${px(0.5)} ${px(1.2)} rgba(0,0,0,.4); }
#tarja2 { height:${px(1.6)}; background:${tema.principal}; }`;
    anima = `tl.fromTo("#bola", {scale:0}, {scale:1, duration:0.4, ease:"back.out(1.5)"}, 0.05);
tl.fromTo("#fig", {y:${U(24)}, rotation:5, opacity:0}, {y:0, rotation:0, opacity:1, duration:0.45, ease:"power3.out"}, 0.15);
${T ? `tl.fromTo("#titulo", {opacity:0, x:${-U(8)}}, {opacity:1, x:0, duration:0.3, ease:"power3.out"}, 0.35);` : ""}
${fr.map((_, k) => `${mostra(`#f${k}`, em[k])} tl.fromTo("#f${k} .q", {scale:0}, {scale:1, duration:0.18, ease:"back.out(2.2)", stagger:0.03}, ${em[k]}); ${k < n - 1 || C ? some(`#f${k}`, ate[k]) : ""}`).join("\n")}
${C ? `${mostra("#tarja", fecho)} ${mostra("#tarja2", fecho, "block")} tl.fromTo("#tarja, #tarja2", {xPercent:-110}, {xPercent:0, duration:0.35, ease:"power3.out", stagger:0.06}, ${fecho});` : ""}`;
  } else if (cena === "conta") {
    texturas.push("moeda.png");
    const p1 = tema.principal, s1 = sobre(p1), CICLO = [{ fundo: tema.escuro, tinta: tema.claro, acento: p1 }, { fundo: tema.claro, tinta: tema.escuro, acento: p1 }, { fundo: p1, tinta: s1, acento: s1 === tema.claro ? tema.escuro : tema.claro }];
    const telas = [...fr.map((t, k) => ({ texto: t, em: em[k], ate: ate[k], conta: !!passos && k === n - 1 })), ...(chamada ? [{ texto: chamada, em: fecho, ate: duracao, fim: true }] : [])], N = telas.length;
    const Z = deitado ? { x: 9, y: H * 0.22, w: W * 0.5, h: H * 0.58 } : { x: 8, y: H * 0.13, w: W - 16, h: H * 0.33 };
    const D = deitado ? H * 0.5 : Math.min(W * 0.44, H * 0.27), mx = deitado ? W * 0.77 : W / 2, my = deitado ? H * 0.52 : H * 0.68;
    const T = titulo ? encaixar(titulo, W * 0.62, 6.4, { alta: true, max: 2.4, min: 1.8, entre: 1.25, espaco: 0.1 }) : null;
    const tela = (t, j) => { const c = CICLO[j % 3];
      if (t.conta) { const tn = Math.min(30, (Z.w * 0.98) / (largura(numero, true) * 1.02), Z.h * 0.52), E = encaixar(t.texto, Z.w, Z.h - tn * 1.05 - 1, { max: 9, min: 2.6, entre: 1.1, fator: 0.92 });
        return `<div class="tela" id="t${j}" style="${ret(Z)};color:${c.tinta}"><div class="num" data-conferir="número" style="font-size:${px(tn)};height:${px(tn * 1.05)}">${passos.map((v, i) => `<span class="ps" id="n${i}">${esc(v)}</span>`).join("")}</div><div class="sub" data-conferir="frase${j + 1}" style="font-size:${px(E.tam)}">${ln(E)}</div></div>`; }
      const E = encaixar(t.texto, Z.w, Z.h, { alta: true, max: 24, min: 3, entre: 0.94, espaco: -0.02 });
      return `<div class="tela" id="t${j}" style="${ret(Z)};color:${c.tinta}"><div class="tx" data-conferir="${t.fim ? "chamada" : `frase${j + 1}`}" style="font-size:${px(E.tam)}">${E.linhas.map((l, i) => `<span class="ln"${i === E.linhas.length - 1 && E.linhas.length > 1 ? ` style="color:${c.acento}"` : ""}>${esc(l)}</span>`).join("")}</div></div>`; };
    corpo = `<div id="cruz"><i></i><b></b></div><div id="cantos"><i style="left:${px(4)};top:${px(4)};border-width:${px(0.25)} 0 0 ${px(0.25)}"></i><i style="right:${px(4)};top:${px(4)};border-width:${px(0.25)} ${px(0.25)} 0 0"></i><i style="left:${px(4)};bottom:${px(4)};border-width:0 0 ${px(0.25)} ${px(0.25)}"></i><i style="right:${px(4)};bottom:${px(4)};border-width:0 ${px(0.25)} ${px(0.25)} 0"></i></div>
<div id="cima">${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : "<span></span>"}<div id="ordem" data-conferir="ordem">${telas.map((_, j) => `<span id="o${j}">${String(j + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}</span>`).join("")}</div></div>
<div id="moeda" style="left:${px(mx - D / 2)};top:${px(my - D / 2)};width:${px(D)};height:${px(D)}"><img src="assets/moeda.png" alt=""></div><div class="papel"></div>
${telas.map(tela).join("\n")}`;
    css = `#fundo { background:${CICLO[0].fundo}; } #cantos, #cima, #cruz { color:${CICLO[0].tinta}; }
#cruz i, #cruz b { position:absolute; background:currentColor; opacity:.22; } #cruz i { left:50%; top:0; width:${px(0.12)}; height:100%; } #cruz b { top:50%; left:0; height:${px(0.12)}; width:100%; }
#cima { position:absolute; left:${px(8)}; top:${px(7)}; width:${px(W - 16)}; display:flex; justify-content:space-between; align-items:flex-start; font-weight:600; text-transform:uppercase; letter-spacing:.1em; line-height:1.25; }
#ordem { font-size:${px(2.2)}; white-space:nowrap; font-variant-numeric:tabular-nums; } #ordem span { display:none; }
#moeda { position:absolute; filter:drop-shadow(${px(0.5)} ${px(0.9)} ${px(1)} rgba(0,0,0,.45)); } #moeda img { display:block; width:100%; height:100%; }
.tela { position:absolute; display:none; flex-direction:column; justify-content:flex-start; align-items:flex-start; }
.tx { font-weight:900; text-transform:uppercase; line-height:.94; letter-spacing:-.02em; }
.num { font-weight:900; text-transform:uppercase; line-height:1.05; letter-spacing:-.02em; white-space:nowrap; font-variant-numeric:tabular-nums; } .ps { display:none; }
.sub { margin-top:${px(1)}; font-family:${letra(tema, true)}; font-style:italic; font-weight:400; line-height:1.1; }`;
    anima = `${telas.map((t, j) => { const c = CICLO[j % 3];
      return `tl.set("#fundo", {backgroundColor:"${c.fundo}"}, ${t.em}); tl.set("#cantos, #cima, #cruz", {color:"${c.tinta}"}, ${t.em}); ${mostra(`#o${j}`, t.em, "inline")} ${j < N - 1 ? some(`#o${j}`, t.ate) : ""}
${mostra(`#t${j}`, t.em)} tl.fromTo("#t${j} .ln", {opacity:0, y:${U(3)}}, {opacity:1, y:0, duration:0.26, ease:"power3.out", stagger:0.07}, ${t.em}); ${j < N - 1 ? some(`#t${j}`, t.ate) : ""}
tl.to("#moeda", {rotation:${(j + 1) * 120}, x:${U((j % 2 ? -1 : 1) * (deitado ? 2 : 7))}, scale:${j % 2 ? 0.86 : 1}, duration:0.5, ease:"back.out(1.4)"}, ${t.em});
${t.conta ? passos.map((_, i) => `${mostra(`#n${i}`, +(t.em + i * 0.085).toFixed(3), "inline")}${i < passos.length - 1 ? ` ${some(`#n${i}`, +(t.em + (i + 1) * 0.085).toFixed(3))}` : ""}`).join("\n") : ""}`; }).join("\n")}
tl.fromTo("#moeda", {scale:0}, {scale:1, duration:0.4, ease:"back.out(1.6)"}, 0.1);`;
  } else if (cena === "nanquim") {
    texturas.push("mancha.png");
    const D = deitado ? H * 0.56 : Math.min(W * 0.7, H * 0.36), cx = deitado ? W * 0.27 : W / 2, cy = deitado ? H * 0.44 : H * 0.4, chao = cy + D * 0.46;
    const Z = deitado ? { x: W * 0.52, y: H * 0.26, w: W * 0.42, h: H * 0.46 } : { x: 8, y: chao + 7, w: W - 16, h: Math.min(H * 0.26, H - chao - 16) };
    const x0 = deitado ? 6 : 5, x1 = deitado ? W * 0.48 : W - 5;
    const telas = [...fr.map((t, k) => ({ texto: t, em: em[k], ate: ate[k], d: DESENHOS[k % 8] })), ...(chamada ? [{ texto: chamada, em: fecho, ate: duracao, fim: true, d: ESTOURO }] : [])], N = telas.length;
    const T = titulo ? encaixar(titulo, W - 16, 8, { max: 3.8, min: 2.6, entre: 1.15, fator: 0.92 }) : null;
    const linha = `M ${x0} ${chao.toFixed(1)} ${Array.from({ length: 9 }, (_, i) => `L ${(x0 + (x1 - x0) * (i + 1) / 9).toFixed(1)} ${(chao + [0.25, -0.2, 0.15, -0.3, 0.2, -0.1, 0.3, -0.25, 0][i]).toFixed(2)}`).join(" ")}`;
    const hachura = Array.from({ length: 16 }, (_, i) => `M ${(cx - D * 0.26 + i * D * 0.035).toFixed(1)} ${(chao + 2.6).toFixed(1)} l 1.6 -1.9`).join(" ");
    const tela = (t, j) => { const E = encaixar(t.texto, Z.w * 0.96, Z.h, { alta: true, max: 11, min: 3, entre: 1.08, espaco: 0.02, fator: 1.1 });
      const linhas = E.linhas.map((l, i) => { if (i < E.linhas.length - 1 && E.linhas.length > 1) return esc(l); const p = l.split(" "); return p.length > 1 || E.linhas.length > 1 ? `${esc(p.slice(0, -1).join(" "))} <b>${esc(p[p.length - 1])}</b>` : esc(l); });
      return `<div class="tela" id="t${j}" style="${ret(Z)}"><div class="tx" data-conferir="${t.fim ? "chamada" : `frase${j + 1}`}" style="font-size:${px(E.tam)}">${linhas.map((l) => `<span class="ln">${l}</span>`).join("")}</div></div>`; };
    corpo = `<div id="mancha" style="left:${px(cx - D * 0.62)};top:${px(cy - D * 0.62)};width:${px(D * 1.24)};height:${px(D * 1.24)}"></div>
<svg id="tinta" viewBox="0 0 ${W} ${H}" fill="none" stroke="${tema.escuro}" stroke-linecap="round" stroke-linejoin="round"><defs><filter id="tremor" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves="2" seed="4" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="0.7"/></filter></defs>
<g filter="url(#tremor)"><path id="chao" d="${linha}" stroke-width=".45" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/><path id="hach" d="${hachura}" stroke-width=".3" opacity="0"/>
${telas.map((t, j) => `<g class="ds" id="d${j}" transform="translate(${(cx - D * 0.42).toFixed(2)} ${(chao - D * 0.86).toFixed(2)}) scale(${(D * 0.84 / 100).toFixed(4)})"><path d="${t.d}" fill="${t.fim ? tema.principal : "rgb(250,250,250)"}" fill-opacity="0" stroke-width="${(0.55 / (D * 0.84 / 100)).toFixed(2)}" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/></g>`).join("\n")}</g></svg>
<div class="papel"></div>
${T ? `<div id="titulo" data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div>` : ""}
${telas.map(tela).join("\n")}`;
    css = `#fundo { background:${tema.claro}; }
#mancha { position:absolute; background:${tema.principal}; opacity:.5; -webkit-mask:url(assets/mancha.png) center / contain no-repeat; mask:url(assets/mancha.png) center / contain no-repeat; }
#tinta { position:absolute; inset:0; width:100%; height:100%; } .ds { display:none; }
#titulo { position:absolute; left:${px(7)}; top:${px(7)}; color:${tema.principal}; font-family:${letra(tema, true)}; font-style:italic; font-weight:600; line-height:1.15; }
.tela { position:absolute; display:none; flex-direction:column; justify-content:${deitado ? "center" : "flex-start"}; align-items:center; text-align:center; }
.tx { font-weight:900; font-style:italic; text-transform:uppercase; line-height:1.08; letter-spacing:.02em; color:rgb(250,250,250); -webkit-text-stroke:.16em ${tema.escuro}; paint-order:stroke fill; filter:drop-shadow(.05em .07em 0 ${tema.escuro}); }
.tx b { font-weight:inherit; color:${tema.principal}; }`;
    anima = `tl.fromTo("#mancha", {scale:0.5, opacity:0}, {scale:1, opacity:0.5, duration:0.6, ease:"power2.out"}, 0.05);
tl.to("#chao", {strokeDashoffset:0, duration:0.5, ease:"power1.inOut"}, 0.1); tl.to("#hach", {opacity:1, duration:0.2}, 0.6);
${telas.map((t, j) => `tl.set("#d${j}", {display:"inline"}, ${t.em}); tl.fromTo("#d${j} path", {strokeDashoffset:1000}, {strokeDashoffset:0, duration:0.8, ease:"power1.inOut"}, ${t.em}); tl.to("#d${j} path", {fillOpacity:1, duration:0.25}, ${(t.em + 0.7).toFixed(2)}); ${j < N - 1 ? `tl.set("#d${j}", {display:"none"}, ${t.ate});` : ""}
${mostra(`#t${j}`, t.em)} tl.fromTo("#t${j} .tx", {opacity:0, scale:0.8}, {opacity:1, scale:1, duration:0.25, ease:"back.out(1.8)"}, ${(t.em + 0.15).toFixed(2)}); ${j < N - 1 ? some(`#t${j}`, t.ate) : ""}`).join("\n")}`;
  } else {
    const s2 = tema.secundaria, tinta2 = sobre(s2);
    const pista = H * 0.09, pw = deitado ? H * 0.42 : Math.min(W * 0.46, H * 0.24), pxc = deitado ? W * 0.76 : W / 2, py = H - pista - pw * 0.8 + 1;
    const col = deitado ? { x: 8, w: W * 0.52 } : { x: 7, w: W - 14 };
    const ED = deitado ? 20 : Math.min(24, H * 0.15), ex = deitado ? col.x + ED / 2 + 2 : W / 2, ey = deitado ? H * 0.07 : H * 0.05;
    const topo = ey + ED + 3, livre = py - 3 - topo;
    const TZ = { x: col.x, y: topo, w: col.w, h: titulo ? livre * 0.46 : 0 }, FZ = { x: col.x + 1, y: topo + TZ.h + (titulo ? 5 : 3), w: col.w - 2, h: livre - TZ.h - (titulo ? 5 : 3) };
    const T = titulo ? encaixar(titulo, TZ.w, TZ.h - 1, { alta: true, max: 13, min: 3, entre: 0.98, espaco: -0.01 }) : null;
    const E = fr.map((t) => encaixar(t, FZ.w - 8, Math.min(FZ.h, 22) - 4, { alta: true, max: 6.4, min: 2.6, entre: 1.06 }));
    const C = chamada ? encaixar(chamada, FZ.w - 10, Math.min(FZ.h, 24) - 5, { alta: true, max: 7.6, min: 2.6, entre: 1.06 }) : null;
    const DENTES = `polygon(${Array.from({ length: 32 }, (_, k) => { const a = (k / 32) * 2 * Math.PI, q = k % 2 ? 42 : 50; return `${(50 + q * Math.cos(a)).toFixed(1)}% ${(50 + q * Math.sin(a)).toFixed(1)}%`; }).join(", ")})`;
    corpo = `<div id="raios"></div><div id="sombra"></div>
<div id="pista" style="height:${px(pista)}"><i></i></div>
<svg id="pacote" viewBox="0 0 120 96" style="left:${px(pxc - pw / 2)};top:${px(py)};width:${px(pw)};height:${px(pw * 0.8)}" stroke="${tema.escuro}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M12 40 H108 V92 H12 Z" fill="${tema.claro}"/><path d="M6 24 H114 V42 H6 Z" fill="${tema.claro}"/><path d="M52 24 H68 V92 H52 Z" fill="${s2}"/><path d="M60 24 C44 4 28 10 36 22 Z M60 24 C76 4 92 10 84 22 Z" fill="${s2}"/><path d="M22 54 H42 M22 64 H36" fill="none" stroke-width="3"/></svg>
<div id="emblema" style="left:${px(ex - ED / 2)};top:${px(ey)};width:${px(ED)};height:${px(ED)};clip-path:${DENTES}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="33" fill="none" stroke="${tinta2}" stroke-width="1.6" stroke-dasharray="1 4" stroke-linecap="round"/><path d="M50 26 L56 42 L74 42 L60 53 L65 70 L50 60 L35 70 L40 53 L26 42 L44 42 Z" fill="${tinta2}"/></svg></div>
${T ? `<div id="titulo" style="${ret(TZ)}"><div data-conferir="titulo" style="font-size:${px(T.tam)}">${ln(T)}</div></div>` : ""}
${fr.map((_, k) => `<div class="fz" id="z${k}" style="${ret(FZ)}"><div class="faixa" data-conferir="frase${k + 1}" style="font-size:${px(E[k].tam)}">${ln(E[k])}</div></div>`).join("\n")}
${C ? `<div class="fz" id="zc" style="${ret(FZ)}"><div class="faixa fim" data-conferir="chamada" style="font-size:${px(C.tam)}">${ln(C)}</div></div>` : ""}`;
    css = `#fundo { background:${tema.principal}; }
#raios { position:absolute; left:50%; top:${px(deitado ? H * 0.5 : H * 0.4)}; width:${px(Math.hypot(W, H) * 2.2)}; height:${px(Math.hypot(W, H) * 2.2)}; margin:${px(-Math.hypot(W, H) * 1.1)} 0 0 ${px(-Math.hypot(W, H) * 1.1)}; background:repeating-conic-gradient(rgba(0,0,0,.14) 0 7.5deg, rgba(255,255,255,.05) 7.5deg 15deg); }
#sombra { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 35%, rgba(0,0,0,.45) 100%); }
#pista { position:absolute; left:0; bottom:0; width:100%; background:${tema.escuro}; border-top:${px(0.5)} solid rgb(90,90,90); } #pista i { position:absolute; left:0; top:46%; width:100%; height:${px(0.5)}; background:repeating-linear-gradient(90deg, ${tema.claro} 0 ${px(5)}, transparent ${px(5)} ${px(9)}); }
#pacote { position:absolute; overflow:visible; filter:drop-shadow(0 ${px(0.6)} ${px(0.6)} rgba(0,0,0,.4)); }
#emblema { position:absolute; background:${s2}; } #emblema svg { display:block; width:100%; height:100%; }
#titulo { position:absolute; display:flex; align-items:center; justify-content:${deitado ? "flex-start" : "center"}; text-align:${deitado ? "left" : "center"}; color:${tema.claro}; font-weight:900; text-transform:uppercase; line-height:.98; letter-spacing:-.01em; text-shadow:.04em .06em 0 ${tema.escuro}; opacity:0; }
.fz { position:absolute; display:none; align-items:flex-start; justify-content:${deitado ? "flex-start" : "center"}; }
.faixa { padding:.38em .8em; background:${tema.claro}; color:${tema.escuro}; font-weight:900; text-transform:uppercase; line-height:1.06; text-align:center; rotate:-2deg; box-shadow:.1em .14em 0 ${tema.escuro}; transform-origin:0 50%; }
.faixa.fim { background:${s2}; color:${tinta2}; }`;
    anima = `tl.to("#raios", {rotation:24, duration:${duracao}, ease:"none"}, 0);
tl.fromTo("#emblema", {scale:0}, {scale:1, duration:0.35, ease:"back.out(2)"}, 0.05); tl.to("#emblema", {rotation:40, duration:${duracao}, ease:"none"}, 0);
tl.fromTo("#pacote", {x:${-U(W)}}, {x:0, duration:0.55, ease:"power3.out"}, 0.1); tl.fromTo("#pacote", {y:0}, {y:${-U(2.4)}, duration:0.14, ease:"power2.out", yoyo:true, repeat:1}, 0.62);
${T ? `tl.fromTo("#titulo", {opacity:0, scale:1.25}, {opacity:1, scale:1, duration:0.25, ease:"power3.in"}, 0.3);` : ""}
${fr.map((_, k) => `${mostra(`#z${k}`, em[k])} tl.fromTo("#z${k} .faixa", {scaleX:0}, {scaleX:1, duration:0.26, ease:"power3.out"}, ${em[k]}); ${k < n - 1 || C ? some(`#z${k}`, ate[k]) : ""}`).join("\n")}
${C ? `${mostra("#zc", fecho)} tl.fromTo("#zc .faixa", {scaleX:0}, {scaleX:1, duration:0.26, ease:"power3.out"}, ${fecho}); tl.to("#zc .faixa", {scale:1.05, duration:0.4, ease:"sine.inOut", yoyo:true, repeat:${Math.max(1, Math.floor((duracao - fecho - 0.3) / 0.4) - 1)}}, ${(fecho + 0.3).toFixed(2)});` : ""}`;
  }

  const estilo = `#fundo { position:absolute; inset:0; }
#cantos { position:absolute; inset:0; } #cantos i { position:absolute; width:${px(2.4)}; height:${px(2.4)}; border:0 solid currentColor; }
.papel { position:absolute; inset:0; background:url(assets/papel.jpg) 0 0 / ${px(62)} ${px(62)}; mix-blend-mode:multiply; pointer-events:none; }
.ln { display:block; white-space:nowrap; }
${css}`;
  const html = moldura({ r, tema, duracao, estilo, corpo: `${gravacao(g, "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover")}<div id="fundo"></div>${corpo}${cena === "cartaz" ? `<div class="papel" style="opacity:.6"></div>` : ""}`, animacao: anima });
  const instantes = [...em.map((t, k) => +Math.min(ate[k] - 0.05, t + 1.3).toFixed(2)), ...(chamada ? [+Math.min(duracao - 0.05, fecho + 1.3).toFixed(2)] : [])];
  return { html, duracao, instantes, texturas };
}

// O exemplo que vira a demonstração: muda com a cena, porque cada uma pede um tipo de frase.
const EXEMPLOS = {
  revista: { titulo: "Antes de publicar", chamada: "Comente ROTEIRO", frases: ["Uma ideia só", "Abra pela dor", "Peça uma ação"] },
  conta: { titulo: "Desafio da caminhada", chamada: "Comente PASSOS", numero: "+120 mil", frases: ["Comece devagar", "Um pouco por dia", "passos no mês"] },
  nanquim: { titulo: "Rascunho", chamada: "Comente ROTEIRO", frases: ["Toda ideia boa", "nasce pequena", "e cresce no papel"] },
  cartaz: { titulo: "Caderno de ideias", chamada: "Só esta semana", frases: ["Cabe no bolso", "Folha que não mancha", "Capa que aguenta chuva"] },
};
export const demo = (pele) => { const e = EXEMPLOS[pele.cena] || EXEMPLOS.revista; return { ...e, frases: e.frases.map((texto) => ({ texto })) }; };
// O exemplo de aperto: oito frases no limite de letras, com palavras compridas. Se isto cabe, o dado de verdade cabe.
export const aperto = (pele) => ({ titulo: "Responsabilização do fornecedor nacional", chamada: "Comente INTERNACIONALIZA", ...(pele.cena === "conta" ? { numero: "R$ 1.250.000" } : {}),
  frases: ["Responsabilização nacional", "Internacionalização da marca", "Sustentabilidade da cadeia", "Desenvolvimento profissional",
    "Acompanhamento de resultados", "Compartilhamento dos dados", "Reposicionamento da empresa", "Transformação bem planejada"].map((texto) => ({ texto })) });
