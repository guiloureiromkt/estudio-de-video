// Roteiro "lista": a gravação (quando há), um título, itens numerados que entram um a um e uma chamada final.
// dados: { titulo, destaque, itens: [{texto, em}], chamada, gravacao: {arquivo, duracao} | null }
// pele:  { numero: "circulo" | "barra" | "nenhum", peso: 700 | 800 }
import { ajustar, esc, gravacao, linhasDe, moldura } from "../base.mjs";

// O que o Claude preenche a partir do pedido e da transcrição, antes de montar.
export const preparo = `titulo: o do pedido; se o pedido disser "automático", a frase que resume a fala, em até 6 palavras. destaque: a palavra mais forte do título.
itens: as linhas do pedido, na ordem; "em" é o segundo em que a pessoa começa a dizer cada uma, lido na transcrição. De 2 a 6 itens, até 28 letras cada.
chamada: a do pedido. gravacao.duracao: a duração do arquivo, em segundos.`;

export function montar({ r, tema, pele, dados }) {
  if (!Array.isArray(dados.itens) || dados.itens.length < 2 || dados.itens.length > 6) throw new Error("o roteiro lista pede de 2 a 6 itens");
  const { px, deitado, u, w, h } = r, g = dados.gravacao, n = dados.itens.length;
  const ultimo = Math.max(...dados.itens.map((i) => i.em));
  const duracao = g ? g.duracao : Math.max(5, +(ultimo + 2.6).toFixed(2));

  // Onde fica cada coisa, em unidades u (1% do lado menor). A gravação ocupa uma fatia: o lado esquerdo no formato
  // deitado, o topo nos outros, e a fatia do topo encolhe quando o quadro é mais baixo, para sobrar lugar à lista.
  const W = w / u, H = h / u;
  const fatia = !g ? 0 : deitado ? 40 : h / w >= 1.6 ? 46 : h / w >= 1.2 ? 38 : 32;
  const emLinha = deitado && !g;                       // sem gravação e deitado: título de um lado, lista do outro
  const areaW = g && deitado ? W * (1 - fatia / 100) : W;
  const areaH = g && !deitado ? H * (1 - fatia / 100) : H;
  const lado = 6, topo = 4, base = dados.chamada ? 12 : 5;
  const util = areaW - 2 * lado;
  const T = g ? 6.4 : 9, I = g ? 4.6 : 6;              // tamanhos de partida do título e do item
  const temMarca = pele.numero !== "nenhum";
  const larguraTitulo = emLinha ? util * 0.42 : util, larguraLista = emLinha ? util * 0.52 : util;
  const alturaCom = (f) => {
    const titulo = linhasDe(dados.titulo, T * f, larguraTitulo) * T * f * 1.06;
    const texto = larguraLista - (temMarca ? I * f * 1.5 + 3 : 0);
    const lista = dados.itens.reduce((s, it) => s + Math.max(I * f * 1.5, linhasDe(it.texto, I * f, texto) * I * f * 1.2), 0) + (n - 1) * I * f * 0.45;
    return emLinha ? Math.max(titulo, lista) : titulo + I * f * 0.9 + lista;
  };
  const f = ajustar(alturaCom, areaH - topo - base);
  const t = T * f, i = I * f, m = i * 1.5;

  const titulo = esc(dados.titulo).replace(esc(dados.destaque || "\u0000"), `<b>${esc(dados.destaque || "")}</b>`);
  const marca = (k) => !temMarca ? "" : `<span class="n ${pele.numero}">${k}</span>`;
  const video = deitado ? `position:absolute;left:0;top:0;width:${fatia}%;height:100%;object-fit:cover` : `position:absolute;left:0;top:0;width:100%;height:${fatia}%;object-fit:cover`;
  const corpo = `${gravacao(g, video)}
<div id="palco" data-caixa="área da lista"><div id="titulo" data-conferir="titulo">${titulo}</div>
<div id="lista">${dados.itens.map((it, k) => `<div class="it" id="it${k}">${marca(k + 1)}<span class="t" data-conferir="item${k + 1}">${esc(it.texto)}</span></div>`).join("")}</div></div>
${dados.chamada ? `<div id="chamada" data-conferir="chamada">${esc(dados.chamada)}</div>` : ""}`;
  const area = !g ? "inset:0" : deitado ? `left:${fatia}%;top:0;right:0;bottom:0` : `left:0;right:0;top:${fatia}%;bottom:0`;
  const estilo = `
#palco { position:absolute; ${area}; display:flex; flex-direction:${emLinha ? "row" : "column"}; align-items:${emLinha ? "center" : "stretch"}; justify-content:center; gap:${px(emLinha ? util * 0.06 : i * 0.9)}; padding:${px(topo)} ${px(lado)} ${px(base)}; }
#titulo { color:${tema.claro}; font-weight:${pele.peso}; font-size:${px(t)}; line-height:1.06; letter-spacing:-0.02em; width:${emLinha ? "42%" : "100%"}; flex:none; overflow-wrap:anywhere; }
#titulo b { color:${tema.principal}; font-weight:inherit; }
#lista { display:flex; flex-direction:column; gap:${px(i * 0.45)}; width:${emLinha ? "52%" : "100%"}; flex:none; }
.it { display:flex; align-items:center; gap:${px(3)}; color:${tema.claro}; font-weight:700; font-size:${px(i)}; line-height:1.2; opacity:0; }
.t { min-width:0; overflow-wrap:anywhere; }
.n { display:inline-flex; align-items:center; justify-content:center; flex:none; font-size:${px(i * 0.74)}; line-height:1; }
.n.circulo { width:${px(m)}; height:${px(m)}; border-radius:50%; border:${px(Math.max(0.35, i * 0.1))} solid ${tema.claro}; }
.n.barra { width:${px(1.2)}; height:${px(m)}; background:${tema.principal}; color:transparent; }
#chamada { position:absolute; left:${g && deitado ? fatia + "%" : "0"}; right:0; bottom:${px(4.5)}; text-align:center; color:${tema.claro}; font-weight:700; font-size:${px(4.4)}; line-height:1.1; opacity:0; }`;
  const animacao = `tl.fromTo("#titulo", {opacity:0, y:${(6 * u).toFixed(0)}}, {opacity:1, y:0, duration:0.5, ease:"power3.out"}, 0.1);
${dados.itens.map((it, k) => `tl.fromTo("#it${k}", {opacity:0, x:${(-8 * u).toFixed(0)}}, {opacity:1, x:0, duration:0.35, ease:"power3.out"}, ${it.em});
tl.to("#it${k} .t", {color:"${tema.principal}", duration:0.2}, ${(it.em + 0.2).toFixed(2)});`).join("\n")}
${dados.chamada ? `tl.fromTo("#chamada", {opacity:0}, {opacity:1, duration:0.3}, ${(duracao - 1.4).toFixed(2)});` : ""}`;
  return { html: moldura({ r, tema, duracao, estilo, corpo, animacao }), duracao };
}

// O exemplo que vira a demonstração: a gravação de exemplo é a silhueta feita por código em public/demo/.
export const demo = { titulo: "3 erros que travam o seu vídeo", destaque: "travam", chamada: "Comente LISTA", gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 6 },
  itens: [{ texto: "Abrir com oi", em: 0.9 }, { texto: "Texto pequeno", em: 2.0 }, { texto: "Câmera parada", em: 3.1 }] };
// O exemplo de aperto: tudo no limite que o preparo permite. Se isto cabe, o dado de verdade cabe.
export const aperto = { titulo: "Planejamento estratégico de comunicação institucional", destaque: "estratégico", chamada: "Comente PLANEJAMENTO", gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 6 },
  itens: ["Responsabilização do fornecedor", "Internacionalização da marca", "Sustentabilidade corporativa", "Desenvolvimento profissional", "Acompanhamento dos resultados", "Compartilhamento dos dados"].map((texto, k) => ({ texto, em: 0.6 + k * 0.7 })) };
