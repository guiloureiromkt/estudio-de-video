#!/usr/bin/env node
// Recorte da pessoa (passo opcional): tira o fundo de uma gravação e devolve outra, com a pessoa já sobre a cor clara
// do tema ou sobre uma imagem. Serve aos estilos de fundo claro e de fundo trocado.
// Quem recorta é a ferramenta backgroundremover (licença MIT, de nadermx), que cada pessoa instala se quiser:
//   pip install backgroundremover
// Sobre a cor clara a pessoa fica do tamanho da gravação; sobre a imagem ela desce para a metade de baixo do quadro,
// menor, para o fundo aparecer em cima (é onde o estilo de fundo trocado escreve).
// Sem ela este passo não roda, e o estilo sai com a pessoa numa moldura. O recorte é lento sem placa de vídeo:
// conte uns dois quadros por segundo, ou doze minutos para um minuto de fala.
// Uso: node cenas/recortar.mjs gravacoes/fala.mp4 --sobre claro            → gravacoes/fala-sobre-claro.mp4
//      node cenas/recortar.mjs gravacoes/fala.mp4 --sobre apoio/fundo.jpg  → gravacoes/fala-sobre-fundo.mp4
// Saída: 0 feito · 2 pedido não atendido · 4 a ferramenta de recorte não está instalada
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerTema } from "./base.mjs";

const raiz = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const sair = (msg, codigo = 2) => { console.error(msg); process.exit(codigo); };
// Só entra arquivo das pastas da pessoa (ou do exemplo). O caminho de verdade é o que conta: atalho para fora não passa.
const dentro = (arq, pastas, oQue) => {
  const alvo = path.resolve(raiz, String(arq || ""));
  if (!fs.existsSync(alvo)) sair(`Não achei ${oQue} em ${alvo}.`);
  const real = fs.realpathSync(alvo);
  if (!pastas.some((p) => real.startsWith(path.join(raiz, p) + path.sep))) sair(`${oQue[0].toUpperCase() + oQue.slice(1)} precisa estar na pasta ${pastas[0]}/ desta pasta de trabalho. Recebi: ${arq}`);
  return real;
};

const [entrada] = process.argv.slice(2).filter((a, k, t) => !a.startsWith("--") && t[k - 1] !== "--sobre");
const sobre = process.argv[process.argv.indexOf("--sobre") + 1];
if (!entrada || !process.argv.includes("--sobre") || !sobre) sair("Uso: node cenas/recortar.mjs gravacoes/arquivo.mp4 --sobre claro   (ou --sobre apoio/imagem.jpg)");
const video = dentro(entrada, ["gravacoes", "public/demo"], "a gravação");
const imagem = sobre === "claro" ? null : dentro(sobre, ["apoio", "public/demo"], "a imagem de fundo");
if (imagem && !/\.(jpe?g|png|webp)$/i.test(imagem)) sair("A imagem de fundo precisa ser jpg, png ou webp.");

const noCaminho = (nome) => (process.env.PATH || "").split(path.delimiter).some((d) => { try { fs.accessSync(path.join(d, nome), fs.constants.X_OK); return true; } catch { return false; } });
if (!noCaminho("backgroundremover")) sair("O recorte de fundo não está instalado nesta máquina. Para instalar: pip install backgroundremover\nSem ele o vídeo sai do mesmo jeito: monte o estilo com a gravação original, e a pessoa aparece numa moldura.", 4);

const roda = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 26 }); return { ok: r.status === 0, saida: (r.stdout || "") + (r.stderr || "") }; };
const medida = roda("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", video]);
const [w, h, taxa] = medida.saida.trim().split(",");
if (!medida.ok || !(w > 0) || !(h > 0)) sair(`Não consegui ler o tamanho da gravação ${entrada}.`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "recorte-")), mascara = path.join(tmp, "mascara.mov");
console.log("Recortando a pessoa do fundo. Isto demora: sem placa de vídeo, uns dois quadros por segundo.");
const br = roda("backgroundremover", ["-i", video, "-m", "u2net_human_seg", "-mk", "-o", mascara]);
if (!br.ok || !fs.existsSync(mascara) || !fs.statSync(mascara).size) { fs.rmSync(tmp, { recursive: true, force: true }); sair(`O recorte não saiu. O que a ferramenta disse por último:\n${br.saida.trim().split("\n").slice(-4).join("\n")}`); }

const saida = path.join(path.dirname(video).startsWith(path.join(raiz, "gravacoes")) ? path.dirname(video) : path.join(raiz, "gravacoes"), `${path.parse(video).name}-sobre-${imagem ? "fundo" : "claro"}.mp4`);
fs.mkdirSync(path.dirname(saida), { recursive: true });
const fundo = imagem ? ["-loop", "1", "-framerate", taxa, "-i", imagem] : ["-f", "lavfi", "-i", `color=c=0x${lerTema().claro.replace("#", "")}:s=${w}x${h}:r=${taxa}`];
const filtro = `[1:v]format=gray,scale=${w}:${h},gblur=sigma=1.5[m];[0:v][m]alphamerge[p];[2:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}[f];${imagem ? `[p]scale=trunc(iw*0.64/2)*2:-2[q];[f][q]overlay=(W-w)/2:H-h:shortest=1` : `[f][p]overlay=shortest=1`},format=yuv420p[v]`;
const ff = roda("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", "-i", video, "-i", mascara, ...fundo, "-filter_complex", filtro, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-shortest", saida]);
fs.rmSync(tmp, { recursive: true, force: true });
if (!ff.ok) sair(`A composição do recorte falhou:\n${ff.saida.trim().split("\n").slice(-4).join("\n")}`);
console.log(`Pronto: ${path.relative(raiz, saida)}\nNo pedido do estilo, use este arquivo como gravação e marque gravacao.recortada como true.`);
