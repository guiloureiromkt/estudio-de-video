// Roteiro "letra": só texto e formas em movimento, uma frase por tela. Não precisa de gravação.
// dados: { frases: [{texto, em?}], titulo, chamada, gravacao: {arquivo, duracao} | null }   (gravacao aqui é a narração: só o som entra)
// pele:  { cena: "palavras" | "formas" | "vidro" | "traco" | "morph" | "dobra" | "esferas", fundo?: "claro" }
//   palavras: uma frase enorme por tela, em caixa alta; o fundo alterna três cores; o título entra em itálico com serifa.
//   formas:   triângulo, círculo e quadrado num cartaz escuro sobre papel quadriculado; as formas trocam de lugar a cada frase.
//   vidro:    cartão translúcido sobre manchas de cor desfocadas, com o número da frase e um botão em pílula que desliza.
//   traco:    uma linha contínua se desenha sobre o escuro a cada frase; letras espaçadas e um ponto de cor.
//   morph:    uma forma só, que se transforma a cada frase; o fundo alterna três cores.
//   dobra:    fundo de cor com dobras de papel e marcas de corte; letra apertada; o título vira uma etiqueta carimbada.
//   esferas:  fundo escuro e esferas brilhantes flutuando na frente de uma frase enorme. Com fundo "claro", o fundo é claro e as esferas são foscas.
import { esc, gravacao, letra, moldura } from "../base.mjs";

// O que o Claude preenche a partir do pedido, antes de montar.
export const preparo = `frases: as linhas do pedido, na ordem, de 2 a 8, até 40 letras cada. titulo e chamada: os do pedido, quando houver.
Sem narração, não preencha "em": cada frase fica 2,2 segundos na tela. Com narração, "em" é o segundo em que a pessoa começa a dizer cada frase,
lido na transcrição, e gravacao é o arquivo da narração com a duração em segundos. Se a narração for só áudio (mp3, m4a, wav), converta antes para mp4
com um quadro preto: ffmpeg -f lavfi -i color=black:s=320x180 -i gravacoes/voz.mp3 -shortest -c:v libx264 -c:a aac gravacoes/voz.mp4`;

const CENAS = ["palavras", "formas", "vidro", "traco", "morph", "dobra", "esferas"];

// A largura de um texto em "alturas de letra": letra estreita, larga, número e maiúscula pesam diferente.
const peso = (c, alta) => c === " " ? 0.3 : /[iIl1.,:;!'|íÍ]/.test(c) ? (alta ? 0.4 : 0.3) : /[mwMW@%]/.test(c) ? (alta ? 1.0 : 0.9) : /[0-9]/.test(c) ? 0.68 : alta || /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(c) ? 0.76 : 0.58;
export const largura = (s, alta) => [...(alta ? s.toUpperCase() : s)].reduce((t, c) => t + peso(c, alta), 0);

// Quebra o texto em linhas e acha a maior letra que cabe na caixa (tudo em unidades u). As linhas saem prontas:
// o navegador não decide quebra nenhuma, e o que a conta diz é o que aparece.
export function encaixar(texto, w, h, { alta = false, max = 30, min = 2.6, entre = 1, espaco = 0, fator = 1 } = {}) {
  const palavras = String(texto).trim().split(/\s+/);
  const mede = (s) => (largura(s, alta) * fator + espaco * s.length);
  for (let tam = max; tam >= min - 1e-9; tam -= 0.2) {
    const linhas = []; let atual = "", cabe = true;
    for (const p of palavras) {
      const tenta = atual ? `${atual} ${p}` : p;
      if (mede(tenta) * tam <= w) { atual = tenta; continue; }
      if (!atual || mede(p) * tam > w) { cabe = false; break; }
      linhas.push(atual); atual = p;
    }
    if (cabe && (linhas.length + 1) * tam * entre <= h) return { tam: +tam.toFixed(1), linhas: [...linhas, atual] };
  }
  return { tam: min, linhas: palavras };   // não coube nem na menor letra: a conferência de borda acusa
}

// A cor de texto que se lê sobre uma cor de fundo: escura sobre fundo claro, clara sobre fundo escuro.
export const luz = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// Uma forma de 24 pontos para o clip-path: todas têm o mesmo número de pontos, e por isso uma vira a outra.
const poligono = (raio) => `polygon(${Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * 2 * Math.PI - Math.PI / 2, d = raio(k, a);
  return `${(50 + d * Math.cos(a)).toFixed(1)}% ${(50 + d * Math.sin(a)).toFixed(1)}%`; }).join(", ")})`;
const FORMAS = [
  poligono(() => 48),                                                                   // círculo
  poligono((k, a) => 46 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))),      // quadrado
  poligono((k) => (k % 4 === 0 ? 50 : k % 2 === 0 ? 27 : 34)),                          // estrela de seis pontas
  poligono((k, a) => 34 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) * 1.38),      // losango
  poligono((k, a) => 30 / Math.max(Math.abs(Math.cos(a)) * 0.62, Math.abs(Math.sin(a)) * 1.5) * 0.98),   // barra deitada
];

export function montar({ r, tema, pele, dados }) {
  const cena = pele.cena;
  if (!CENAS.includes(cena)) throw new Error(`o roteiro letra não conhece a cena "${cena}"`);
  const fr = dados.frases;
  if (!Array.isArray(fr) || fr.length < 2 || fr.length > 8) throw new Error("o roteiro letra pede de 2 a 8 frases");
  fr.forEach((f, k) => { if (!f || !String(f.texto || "").trim()) throw new Error(`a frase ${k + 1} está vazia`);
    if (String(f.texto).length > 40) throw new Error(`a frase ${k + 1} tem mais de 40 letras: "${f.texto}"`); });
  if (dados.titulo && String(dados.titulo).length > 40) throw new Error("o título tem mais de 40 letras");
  if (dados.chamada && String(dados.chamada).length > 24) throw new Error("a chamada final tem mais de 24 letras");
  const { px, deitado, u, w, h } = r, W = w / u, H = h / u, g = dados.gravacao || null, n = fr.length;
  if (g && !(g.duracao >= 4)) throw new Error("a narração precisa ter pelo menos 4 segundos");

  // O tempo de cada tela. O título só ganha tela própria nas cenas em que ele não vira etiqueta.
  const tituloTela = !!dados.titulo && cena !== "dobra";
  const abre = tituloTela ? 1.6 : 0.3;
  const em = fr.map((f, k) => typeof f.em === "number" ? f.em : +(abre + k * 2.2).toFixed(2));
  const duracao = g ? g.duracao : +(abre + n * 2.2 + (dados.chamada ? 1.8 : 0.4)).toFixed(2);
  const fecho = dados.chamada ? +(duracao - 1.8).toFixed(2) : duracao;
  em.forEach((t, k) => { if (t < (k ? em[k - 1] + 0.4 : tituloTela ? 0.8 : 0) || t > fecho - 0.4) throw new Error(`a frase ${k + 1} entra fora de hora (${t}s): cada frase precisa de pelo menos 0,4 segundo na tela${tituloTela ? ", e o título de 0,8" : ""}`); });
  const telas = [...(tituloTela ? [{ tipo: "titulo", texto: dados.titulo, em: 0, ate: em[0] }] : []),
    ...fr.map((f, k) => ({ tipo: "frase", texto: String(f.texto), em: em[k], ate: k < n - 1 ? em[k + 1] : fecho })),
    ...(dados.chamada ? [{ tipo: "chamada", texto: dados.chamada, em: fecho, ate: duracao }] : [])];
  const N = telas.length;

  // As três combinações de cor que as cenas "palavras" e "morph" alternam, e a tinta que se lê sobre a cor principal.
  const sobre = luz(tema.principal) > 0.45 ? tema.escuro : tema.claro;
  const ciclo = [{ fundo: tema.claro, tinta: tema.escuro, acento: tema.principal }, { fundo: tema.principal, tinta: sobre, acento: sobre === tema.claro ? tema.escuro : tema.claro }, { fundo: tema.escuro, tinta: tema.claro, acento: tema.principal }];
  const cor = (j) => cena === "palavras" || cena === "morph" ? ciclo[j % 3]
    : cena === "dobra" ? (telas[j].tipo === "chamada" ? ciclo[0] : { fundo: tema.principal, tinta: tema.escuro, acento: tema.claro })
    : cena === "vidro" ? { fundo: tema.escuro, tinta: tema.claro, acento: tema.claro }
    : cena === "esferas" && pele.fundo === "claro" ? { fundo: tema.claro, tinta: tema.escuro, acento: tema.principal }
    : { fundo: tema.escuro, tinta: tema.claro, acento: tema.principal };

  // Onde fica o texto (Z) e as peças de cada cena, em u.
  let Z, K = null, S = null, G = null;
  if (cena === "palavras") Z = { x: 7, y: H * 0.17, w: W - 14, h: H * 0.66 };
  else if (cena === "formas") {
    K = deitado ? { w: Math.min(W - 30, (H - 16) * 1.9), h: H - 16 } : { w: W - 14, h: Math.min(H - 28, (W - 14) * 1.3) };
    K.x = (W - K.w) / 2; K.y = (H - K.h) / 2;
    S = deitado ? { x: K.x + 4, y: K.y + 4, w: K.w * 0.42, h: K.h - 8 } : { x: K.x + 4, y: K.y + 4, w: K.w - 8, h: K.h * 0.6 };
    Z = deitado ? { x: K.x + K.w * 0.48, y: K.y + 6, w: K.w * 0.52 - 6, h: K.h - 12 } : { x: K.x + 5, y: K.y + K.h * 0.66, w: K.w - 10, h: K.h * 0.34 - 5 };
  } else if (cena === "vidro") {
    G = deitado ? { w: W * 0.62, h: H * 0.6 } : { w: W - 16, h: Math.min(H * 0.42, 74) };
    G.x = (W - G.w) / 2; G.y = (H - G.h) / 2 - 4;
    Z = { x: G.x + 5, y: G.y + 13, w: G.w - 10, h: G.h - 18 };
  } else if (cena === "traco") Z = { x: 8, y: H * 0.72, w: W - 16, h: H * 0.2 };
  else if (cena === "morph") Z = { x: 8, y: H * 0.62, w: W - 16, h: H * 0.24 };
  else if (cena === "dobra") Z = { x: 10, y: H * 0.18, w: W - 20, h: H * 0.52 };
  else Z = { x: 6, y: H * 0.27, w: W - 12, h: H * 0.46 };
  const ret = (q) => `left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)}`;

  // A letra de cada cena: caixa alta ou não, tamanho máximo, espaço entre linhas e entre letras.
  const L = { palavras: { alta: true, max: 34, entre: 0.95, espaco: -0.03, peso: 900, lado: "flex-start" },
    formas: { alta: true, max: 12, entre: 1, espaco: -0.02, peso: 900, lado: "flex-start" },
    vidro: { alta: false, max: 9, entre: 1.14, espaco: -0.01, peso: 600, lado: "flex-start" },
    traco: { alta: true, max: 4.4, entre: 1.7, espaco: 0.28, peso: 400, fator: 0.9, lado: "center" },
    morph: { alta: false, max: 7, entre: 1.16, espaco: -0.01, peso: 600, lado: "center" },
    dobra: { alta: true, max: 26, entre: 0.94, espaco: -0.04, peso: 900, lado: "flex-start" },
    esferas: { alta: true, max: 30, entre: 0.95, espaco: -0.03, peso: 900, lado: "center" } }[cena];
  const serifaNoTitulo = cena === "palavras";   // o título em itálico com serifa, caixa mista
  const tela = (t, j) => {
    const c = cor(j), comSerifa = serifaNoTitulo && t.tipo === "titulo";
    const o = comSerifa ? { alta: false, max: 13, entre: 1.08, espaco: 0, fator: 0.92 } : L;
    const e = encaixar(t.texto, Z.w, Z.h, o);
    const ultima = e.linhas.length - 1;
    // a última palavra ganha a cor de destaque: na chamada, sempre; nas frases, nas cenas "morph" e "dobra"
    const pinta = (linha, k) => { const destaca = k === ultima && (t.tipo === "chamada" || ((cena === "morph" || cena === "dobra") && t.tipo === "frase" && t.texto.trim().includes(" ")));
      if (!destaca) return esc(linha);
      const p = linha.split(" "), fim = p.pop();
      return `${esc(p.join(" "))}${p.length ? " " : ""}<b style="color:${c.acento}">${esc(fim)}</b>`; };
    const numero = cena === "vidro" ? `<div class="num">${String(j + 1).padStart(2, "0")}</div>` : "";
    return `<div class="tela" id="t${j}">${numero}<div class="tx" data-conferir="${t.tipo}${t.tipo === "frase" ? j + 1 - (tituloTela ? 1 : 0) : ""}" style="font-size:${px(e.tam)};color:${c.tinta};${comSerifa ? `font-family:${letra(tema, true).replace(/"/g, "'")};font-style:italic;font-weight:400;text-transform:none;letter-spacing:0;line-height:1.08;` : ""}">${e.linhas.map((l, k) => `<span class="ln">${pinta(l, k)}</span>`).join("")}</div></div>`;
  };

  // As peças de cada cena.
  const cantos = `<div id="cantos"><i style="left:${px(4)};top:${px(4)};border-width:${px(0.25)} 0 0 ${px(0.25)}"></i><i style="right:${px(4)};top:${px(4)};border-width:${px(0.25)} ${px(0.25)} 0 0"></i><i style="left:${px(4)};bottom:${px(4)};border-width:0 0 ${px(0.25)} ${px(0.25)}"></i><i style="right:${px(4)};bottom:${px(4)};border-width:0 ${px(0.25)} ${px(0.25)} 0"></i></div>`;
  let pecas = "", css = "", anima = "";
  if (cena === "palavras") {
    pecas = cantos;
    anima = telas.map((t, j) => `tl.set("#fundo", {backgroundColor:"${cor(j).fundo}"}, ${t.em});\ntl.set("#cantos", {color:"${cor(j).tinta}"}, ${t.em});`).join("\n");
  } else if (cena === "formas") {
    const s = Math.min(S.w, S.h) * 0.42;
    const vagas = [[S.x + S.w * 0.05, S.y + S.h * 0.05], [S.x + S.w * 0.95 - s, S.y + S.h * 0.05], [S.x + (S.w - s) / 2, S.y + S.h * 0.95 - s]];
    pecas = `<div id="cartaz"></div>${["tri", "bola", "quad"].map((f, k) => `<div class="forma ${f}" id="fm${k}" style="left:${px(vagas[k][0])};top:${px(vagas[k][1])};width:${px(s)};height:${px(s)}"></div>`).join("")}
${[[3, 3], [W - 5, 3], [3, H - 5], [W - 5, H - 5]].map(([x, y]) => `<div class="mira" style="left:${px(x)};top:${px(y)}"></div>`).join("")}`;
    css = `#fundo { background-color:${tema.claro}; background-image:linear-gradient(rgba(0,0,0,.08) ${px(0.14)}, transparent ${px(0.14)}),linear-gradient(90deg, rgba(0,0,0,.08) ${px(0.14)}, transparent ${px(0.14)}); background-size:${px(4)} ${px(4)}; }
#cartaz { position:absolute; ${ret(K)}; background:${tema.escuro}; }
.forma { position:absolute; } .tri { background:${tema.secundaria}; clip-path:polygon(50% 4%, 100% 96%, 0 96%); } .bola { background:${tema.principal}; border-radius:50%; } .quad { background:${tema.claro}; }
.mira { position:absolute; width:${px(2)}; height:${px(2)}; background:linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)) 50% 0 / ${px(0.2)} 100% no-repeat, linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)) 0 50% / 100% ${px(0.2)} no-repeat; }`;
    anima = telas.map((t, j) => [0, 1, 2].map((k) => { const v = vagas[(k + j) % 3];
      return `tl.to("#fm${k}", {x:${((v[0] - vagas[k][0]) * u).toFixed(0)}, y:${((v[1] - vagas[k][1]) * u).toFixed(0)}, rotation:${j * 90}, duration:0.6, ease:"power3.inOut"}, ${t.em});`; }).join("\n")).join("\n");
  } else if (cena === "vidro") {
    const P = { x: G.x, y: G.y + G.h + 4, w: Math.min(G.w * 0.55, 46), h: 6.4 }, passo = (P.w - 6.4) / Math.max(1, N - 1);
    pecas = `<div class="mancha" id="m1"></div><div class="mancha" id="m2"></div><div class="mancha" id="m3"></div><div id="vidro"></div><div id="pilula"><div id="botao"></div></div>`;
    css = `#fundo { background:${tema.escuro}; }
.mancha { position:absolute; border-radius:50%; filter:blur(${px(9)}); }
#m1 { left:${px(-W * 0.15)}; top:${px(H * 0.08)}; width:${px(W * 0.75)}; height:${px(W * 0.75)}; background:${tema.principal}; opacity:.85; }
#m2 { left:${px(W * 0.45)}; top:${px(H * 0.5)}; width:${px(W * 0.7)}; height:${px(W * 0.7)}; background:${tema.secundaria}; opacity:.6; }
#m3 { left:${px(W * 0.1)}; top:${px(H * 0.78)}; width:${px(W * 0.5)}; height:${px(W * 0.5)}; background:${tema.principal}; opacity:.5; }
#vidro { position:absolute; ${ret(G)}; background:rgba(255,255,255,.13); border:${px(0.15)} solid rgba(255,255,255,.4); border-radius:${px(4)}; box-shadow:0 ${px(2)} ${px(6)} rgba(0,0,0,.28); backdrop-filter:blur(${px(3)}); }
#pilula { position:absolute; ${ret(P)}; background:rgba(255,255,255,.13); border:${px(0.15)} solid rgba(255,255,255,.4); border-radius:${px(3.2)}; }
#botao { position:absolute; left:${px(0.7)}; top:${px(0.55)}; width:${px(5)}; height:${px(5)}; border-radius:50%; background:${tema.claro}; }
.tx b { font-weight:800; }
.num { position:absolute; left:0; top:${px(-10)}; color:${tema.claro}; opacity:.75; font-weight:300; font-size:${px(5.4)}; line-height:1; letter-spacing:0; }`;
    anima = `tl.to("#m1", {x:${(10 * u).toFixed(0)}, y:${(8 * u).toFixed(0)}, duration:${duracao}, ease:"sine.inOut"}, 0);
tl.to("#m2", {x:${(-12 * u).toFixed(0)}, y:${(-10 * u).toFixed(0)}, duration:${duracao}, ease:"sine.inOut"}, 0);
${telas.map((t, j) => j ? `tl.to("#botao", {x:${(passo * j * u).toFixed(0)}, duration:0.45, ease:"power3.inOut"}, ${t.em});` : "").join("\n")}`;
  } else if (cena === "traco") {
    const D = { x: 6, y: H * 0.08, w: W - 12, h: H * 0.58 };
    pecas = `<svg id="linha" viewBox="0 0 100 92" preserveAspectRatio="xMidYMid meet" style="position:absolute;${ret(D)}">
<path id="risco" pathLength="1000" d="M2 70 L14 70 L14 52 L24 42 L34 52 L34 70 L44 70 C50 70 50 58 56 58 C64 58 64 74 56 74 C48 74 48 60 58 54 L70 40 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 L62 26 L78 12 L94 26 L94 60 C94 76 82 80 76 84 L98 84" fill="none" stroke="${tema.claro}" stroke-width="0.55" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1000" stroke-dashoffset="1000"/>
<g id="ponto" opacity="0"><circle cx="79" cy="40" r="4.6" fill="${tema.principal}"/><path d="M79 36.8 L79.9 39.1 L82.2 40 L79.9 40.9 L79 43.2 L78.1 40.9 L75.8 40 L78.1 39.1 Z" fill="${tema.escuro}"/></g></svg>`;
    css = `#fundo { background:radial-gradient(ellipse at 50% 38%, rgba(255,255,255,.07), transparent 62%), ${tema.escuro}; }`;
    const metade = telas.findIndex((_, j) => (j + 1) / N >= 0.6);
    anima = `${telas.map((t, j) => `tl.to("#risco", {strokeDashoffset:${Math.round(1000 * (1 - (j + 1) / N))}, duration:${Math.min(1.2, t.ate - t.em).toFixed(2)}, ease:"power2.inOut"}, ${t.em});`).join("\n")}
tl.to("#ponto", {opacity:1, duration:0.3}, ${(telas[Math.max(0, metade)].em + 0.6).toFixed(2)});`;
  } else if (cena === "morph") {
    const s = Math.min(W * 0.58, H * 0.38), F = { x: (W - s) / 2, y: H * 0.35 - s / 2, w: s, h: s };
    pecas = `<div id="forma" style="${ret(F)}"></div><div id="pontos">${telas.map(() => "<i></i>").join("")}<b id="vez"></b></div>`;
    css = `#forma { position:absolute; background:${cor(0).tinta}; clip-path:${FORMAS[0]}; }
#pontos { position:absolute; right:${px(8)}; bottom:${px(6)}; display:flex; gap:${px(1.2)}; color:${cor(0).tinta}; }
#pontos i { display:block; width:${px(1)}; height:${px(1)}; border-radius:50%; background:currentColor; opacity:.35; }
#vez { position:absolute; left:0; top:0; width:${px(1)}; height:${px(1)}; border-radius:50%; background:currentColor; }`;
    anima = telas.map((t, j) => `tl.to("#fundo", {backgroundColor:"${cor(j).fundo}", duration:0.3}, ${t.em});
tl.to("#forma", {clipPath:"${FORMAS[j % FORMAS.length]}", backgroundColor:"${j % 3 === 1 ? cor(j).acento : cor(j).tinta}", rotation:${j * 45}, duration:0.6, ease:"power2.inOut"}, ${t.em});
tl.set("#pontos", {color:"${cor(j).tinta}"}, ${t.em});
tl.to("#vez", {x:${(2.2 * j * u).toFixed(0)}, duration:0.3}, ${t.em});`).join("\n");
  } else if (cena === "dobra") {
    const E = { x: Z.x, y: H * 0.78, w: Math.min(W - 20, 64) };
    pecas = `<div id="dobras"></div>${[[Z.x - 3, Z.y - 3, "1 0 0 1"], [Z.x + Z.w + 1, Z.y - 3, "1 1 0 0"], [Z.x - 3, Z.y + Z.h + 1, "0 0 1 1"], [Z.x + Z.w + 1, Z.y + Z.h + 1, "0 1 1 0"]].map(([x, y, b]) => `<i class="corte" style="left:${px(x)};top:${px(y)};border-width:${b.split(" ").map((v) => px(+v * 0.25)).join(" ")}"></i>`).join("")}
${dados.titulo ? `<div id="etiqueta" data-conferir="titulo" style="left:${px(E.x)};top:${px(E.y)};max-width:${px(E.w)}">${esc(dados.titulo)}</div>` : ""}`;
    css = `#fundo { background:${tema.principal}; }
#dobras { position:absolute; inset:0; background:linear-gradient(90deg, transparent calc(50% - ${px(0.1)}), rgba(255,255,255,.5) 50%, transparent calc(50% + ${px(0.1)})), linear-gradient(transparent calc(50% - ${px(0.1)}), rgba(255,255,255,.5) 50%, transparent calc(50% + ${px(0.1)})), linear-gradient(90deg, rgba(0,0,0,.09), transparent 50%, rgba(0,0,0,.06)), linear-gradient(rgba(255,255,255,.07), transparent 50%, rgba(0,0,0,.07)); }
.corte { position:absolute; width:${px(2)}; height:${px(2)}; border:0 solid ${tema.escuro}; }
#etiqueta { position:absolute; padding:${px(1)} ${px(1.8)}; border:${px(0.3)} solid ${tema.escuro}; color:${tema.escuro}; font-weight:600; font-size:${px(2.6)}; line-height:1.25; letter-spacing:0.14em; text-transform:uppercase; transform:rotate(-3deg); transform-origin:0 50%; overflow-wrap:anywhere; opacity:0; }`;
    anima = `${telas.map((t, j) => `tl.set("#fundo", {backgroundColor:"${cor(j).fundo}"}, ${t.em});`).join("\n")}
${dados.titulo ? `tl.fromTo("#etiqueta", {opacity:0, scale:1.3}, {opacity:1, scale:1, duration:0.2, ease:"power3.in"}, ${(em[0] + 0.5).toFixed(2)});` : ""}`;
  } else {
    const bolas = [[-6, 0.7, 30], [58, 0.78, 22], [70, 0.14, 12], [12, 0.12, 8], [84, 0.5, 15], [36, 0.9, 10], [2, 0.36, 6]];
    pecas = `${cantos}${bolas.map(([x, y, d], k) => `<div class="bola" id="b${k}" style="z-index:${d >= 20 ? 1 : 3};left:${px(x / 100 * W)};top:${px(y * H - d / 2)};width:${px(d)};height:${px(d)}"></div>`).join("")}`;
    css = pele.fundo === "claro" ? `#fundo { background:${tema.claro}; }
#cantos { color:${tema.cinza}; }
.bola { position:absolute; border-radius:50%; background:radial-gradient(circle at 34% 28%, rgb(255,255,255) 0%, ${tema.claro} 34%, rgb(204,204,204) 78%, rgb(168,168,168) 100%); box-shadow:0 ${px(2)} ${px(4)} rgba(0,0,0,.22); }
.bola:nth-child(3n) { background:radial-gradient(circle at 34% 28%, ${tema.claro} 0%, ${tema.principal} 38%, ${tema.principal} 70%, ${tema.escuro} 135%); }` : `#fundo { background:${tema.escuro}; }
#cantos { color:${tema.cinza}; }
.bola { position:absolute; border-radius:50%; background:radial-gradient(circle at 34% 28%, ${tema.claro} 0%, ${tema.principal} 20%, ${tema.escuro} 68%); box-shadow:inset ${px(-0.6)} ${px(-0.8)} ${px(2)} ${tema.principal}99, 0 ${px(1.5)} ${px(4)} rgba(0,0,0,.5); }`;
    anima = bolas.map(([, , d], k) => `tl.to("#b${k}", {x:${((k % 2 ? -1 : 1) * (3 + d / 6) * u).toFixed(0)}, y:${(-(6 + d / 2.5) * u).toFixed(0)}, duration:${duracao}, ease:"sine.inOut"}, 0);`).join("\n");
  }

  const entrada = { palavras: `{opacity:0, scale:1.12}, {opacity:1, scale:1, duration:0.16, ease:"power2.out"}`, dobra: `{opacity:0, y:${(4 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.22, ease:"power3.out"}`,
    esferas: `{opacity:0, scale:0.9}, {opacity:1, scale:1, duration:0.3, ease:"power3.out"}` }[cena] || `{opacity:0, y:${(2 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.3, ease:"power3.out"}`;
  const corpo = `${gravacao(g, "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover")}<div id="fundo"></div>${pecas}
${telas.map(tela).join("\n")}`;
  const estilo = `#fundo { position:absolute; inset:0; background:${cor(0).fundo}; }
#cantos { position:absolute; inset:0; color:${cor(0).tinta}; } #cantos i { position:absolute; width:${px(2.4)}; height:${px(2.4)}; border:0 solid currentColor; }
.tela { position:absolute; ${ret(Z)}; display:none; flex-direction:column; justify-content:center; align-items:${L.lado}; z-index:2; }
.tx { font-weight:${L.peso}; line-height:${L.entre}; letter-spacing:${L.espaco}em; ${L.alta ? "text-transform:uppercase;" : ""} text-align:${L.lado === "center" ? "center" : "left"}; }
.ln { display:block; white-space:nowrap; } .tx b { font-weight:inherit; }
${css}`;
  const animacao = `${telas.map((t, j) => `tl.set("#t${j}", {display:"flex"}, ${t.em});
tl.fromTo("#t${j} .tx", ${entrada}, ${t.em});
${j < N - 1 ? `tl.set("#t${j}", {display:"none"}, ${t.ate});` : ""}`).join("\n")}
${anima}`;
  const instantes = telas.map((t) => +Math.min(duracao - 0.05, (t.em + t.ate) / 2 + 0.2).toFixed(2));
  return { html: moldura({ r, tema, duracao, estilo, corpo, animacao }), duracao, instantes };
}

// O exemplo que vira a demonstração.
export const demo = { titulo: "Antes de gravar", chamada: "Comente ROTEIRO", frases: [{ texto: "Uma ideia só" }, { texto: "Abra pela dor" }, { texto: "Peça uma ação" }] };
// O exemplo de aperto: tudo no limite. Se isto cabe, o dado de verdade cabe.
export const aperto = { titulo: "Responsabilização do fornecedor nacional", chamada: "Comente INTERNACIONALIZA",
  frases: ["Responsabilização do fornecedor nacional", "Internacionalização da marca brasileira", "Sustentabilidade corporativa verdadeira", "Desenvolvimento profissional continuado",
    "Acompanhamento semanal dos resultados", "Compartilhamento responsável dos dados", "Reposicionamento estratégico da empresa", "Transformação organizacional planejada"].map((texto) => ({ texto })) };
