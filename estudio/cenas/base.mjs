// O que todo roteiro de cena usa. Nenhuma cor e nenhuma fonte são escritas aqui: vêm de src/tema.ts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const FORMATOS = { "9x16": [1080, 1920], "4x5": [1080, 1350], "1x1": [1080, 1080], "16x9": [1920, 1080] };

// Lê as cores do bloco MARCA e a fonte (FAMILIA e o arquivo do loadFont) de src/tema.ts.
export function lerTema() {
  const t = fs.readFileSync(path.join(AQUI, "../src/tema.ts"), "utf8");
  const ini = t.indexOf("export const MARCA");
  const bloco = t.slice(ini, t.indexOf("};", ini));
  const cor = (nome) => {
    const m = bloco.match(new RegExp(`${nome}:\\s*"(#[0-9A-Fa-f]{6})"`));
    if (!m) throw new Error(`não achei a cor "${nome}" em src/tema.ts`);
    return m[1];
  };
  const familia = (t.match(/FAMILIA\s*=\s*\{\s*titulo:\s*"([^"]+)"/) || [, "Inter"])[1];
  const arquivo = (t.match(/staticFile\("(fontes\/[^"]+\.woff2)"\)/) || [, "fontes/inter.woff2"])[1];
  const serifa = (t.match(/FAMILIA\s*=\s*\{[^}]*serifa:\s*"([^"]+)"/) || [, null])[1];
  return { principal: cor("principal"), secundaria: cor("secundaria"), claro: cor("claro"), escuro: cor("escuro"), cinza: cor("cinza"), familia, serifa, arquivoDaFonte: arquivo };
}

// A régua de todo estilo: u = 1% do lado menor. Toda medida de um roteiro sai de px(n).
export function regua(formato) {
  const [w, h] = FORMATOS[formato];
  const u = Math.min(w, h) / 100;
  return { w, h, u, deitado: w > h, px: (n) => `${(n * u).toFixed(1)}px` };
}

// Quantas linhas um texto ocupa numa largura (tudo em unidades u). Conta por cima, de propósito:
// 0,6 da altura da letra por caractere é mais largo que quase toda fonte de título.
export const linhasDe = (texto, tamanho, largura) => Math.max(1, Math.ceil((String(texto).length * 0.6 * tamanho) / Math.max(1, largura)));

// Acha o maior fator de escala (entre max e min) em que a altura pedida cabe na altura que existe.
// alturaCom(f) devolve a altura que o conteúdo ocupa com as letras multiplicadas por f.
export function ajustar(alturaCom, cabe, { max = 1.5, min = 0.6 } = {}) {
  for (let f = max; f >= min - 1e-9; f -= 0.05) if (alturaCom(f) <= cabe) return +f.toFixed(2);
  return min;
}

// A família de letra de um elemento: a com serifa, quando o tema tem uma, ou a do tema.
export const letra = (tema, serifa) => serifa && tema.serifa ? `"${tema.serifa}", Georgia, serif` : `"${tema.familia}", Arial, sans-serif`;

// O nome que uma imagem de apoio ganha dentro do projeto montado (a cópia é feita pelo montar.mjs, na mesma ordem).
export const arquivoDeApoio = (a, k) => {
  const ext = path.extname(String(a.arquivo)).toLowerCase();
  if (![".jpg", ".jpeg", ".png", ".webp"].includes(ext)) throw new Error(`a imagem de apoio precisa ser jpg, png ou webp: ${a.arquivo}`);
  return `assets/apoio-${k + 1}${ext}`;
};

// Escapa texto vindo do pedido antes de pôr no HTML.
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// A gravação da pessoa, quando o estilo usa. O som sai dela.
export const gravacao = (g, css) => g ? `<video id="rosto" class="clip" style="${css}" src="assets/base.mp4" data-start="0" data-duration="${g.duracao}" data-track-index="0" playsinline data-has-audio="true"></video>` : "";

// A moldura comum: página do tamanho do formato (o quadro, #root, é a referência de tudo que é posicionado: a janela
// do navegador que confere a borda pode ser menor que o quadro), a animação registrada como o HyperFrames espera,
// e a conferência de borda, que acusa três coisas: elemento com data-conferir que passa do quadro (ou cujo texto vaza
// da própria caixa); caixa com data-caixa cujo conteúdo não coube nela; e dois elementos com data-conferir um por cima
// do outro (quem se sobrepõe de propósito leva data-pode-sobrepor).
export function moldura({ r, tema, duracao, estilo, corpo, animacao }) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8" />
<meta name="viewport" content="width=${r.w}, height=${r.h}" /><script src="assets/gsap.min.js"></script><style>
@font-face { font-family: "${tema.familia}"; src: url("assets/fonte.woff2") format("woff2"); font-weight: 100 900; }${tema.serifa ? `
@font-face { font-family: "${tema.serifa}"; src: url("assets/serifa.woff2") format("woff2"); font-weight: 100 900; font-style: normal; }
@font-face { font-family: "${tema.serifa}"; src: url("assets/serifa-italico.woff2") format("woff2"); font-weight: 100 900; font-style: italic; }` : ""}
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:${r.w}px; height:${r.h}px; overflow:hidden; background:${tema.escuro}; font-family: "${tema.familia}", Arial, sans-serif; }
#root { position:relative; width:${r.w}px; height:${r.h}px; overflow:hidden; }
${estilo}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${duracao}" data-fps="30" data-width="${r.w}" data-height="${r.h}">${corpo}</div>
<script>window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
${animacao}
window.__timelines["main"] = tl; tl.seek(0);
window.__foraDoQuadro = (t) => { tl.seek(t);
  const els = [...document.querySelectorAll("[data-conferir]")], ret = (el) => el.getBoundingClientRect();
  const fora = els.filter((el) => { const b = ret(el);
    return b.left < -1 || b.top < -1 || b.right > ${r.w} + 1 || b.bottom > ${r.h} + 1 || el.scrollWidth > el.clientWidth + 1; }).map((el) => el.dataset.conferir);
  const caixas = [...document.querySelectorAll("[data-caixa]")].filter((c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1).map((c) => "não coube em " + c.dataset.caixa);
  const sobre = [];
  els.forEach((a, i) => els.slice(i + 1).forEach((b) => {
    if (a.contains(b) || b.contains(a) || "podeSobrepor" in a.dataset || "podeSobrepor" in b.dataset) return;
    const x = ret(a), y = ret(b);
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2) sobre.push(a.dataset.conferir + " por cima de " + b.dataset.conferir);
  }));
  return [...fora, ...caixas, ...sobre]; };
</script></body></html>`;
}
