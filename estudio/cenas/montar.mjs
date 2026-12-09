#!/usr/bin/env node
// Monta o projeto HyperFrames de um estilo. Uso:
//   node cenas/montar.mjs <id> --formato 9x16 --demo   --saida out/x
//   node cenas/montar.mjs <id> --formato 9x16 --aperto --saida out/x
//   node cenas/montar.mjs <id> --formato 9x16 --dados out/x/dados.json --saida out/x
// Sai com 0 se montou e nada passou da borda; 3 se algo passou da borda; 2 se o pedido não pôde ser atendido.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FORMATOS, lerTema, regua } from "./base.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const arg = (nome) => { const i = process.argv.indexOf(`--${nome}`); return i > 0 ? process.argv[i + 1] : undefined; };
const sair = (msg, codigo = 2) => { console.error(msg); process.exit(codigo); };
const id = process.argv[2];
const formato = arg("formato") || "9x16";
const saida = path.resolve(arg("saida") || `out/${id}-${formato}`);
if (!FORMATOS[formato]) sair(`formato desconhecido: ${formato}. Use ${Object.keys(FORMATOS).join(", ")}`);

// O catálogo fica na raiz do pacote; na pasta de trabalho de quem usa, a cópia fica em cenas/estilos.json.
const cat = [path.join(AQUI, "estilos.json"), path.join(AQUI, "../../catalogo/estilos.json")].find((p) => fs.existsSync(p));
const catalogo = JSON.parse(fs.readFileSync(cat, "utf8"));
const estilo = catalogo.estilos.find((e) => e.id === id);
if (!estilo) sair(`O estilo "${id}" não está no catálogo ${catalogo.versao} desta pasta. Atualize o pacote (claude plugin update video@estudio-de-video) e rode node cenas/atualizar-pasta.mjs.`);

const roteiro = await import(`./roteiros/${estilo.roteiro}.mjs`);
const dados = process.argv.includes("--demo") ? roteiro.demo : process.argv.includes("--aperto") ? roteiro.aperto : JSON.parse(fs.readFileSync(arg("dados"), "utf8"));
const r = regua(formato), tema = lerTema();
let feito;
try { feito = roteiro.montar({ r, tema, pele: estilo.pele, dados }); } catch (e) { sair(`Não deu para montar ${id}: ${e.message}`); }

fs.mkdirSync(path.join(saida, "assets"), { recursive: true });
fs.copyFileSync(path.join(AQUI, "../node_modules/gsap/dist/gsap.min.js"), path.join(saida, "assets/gsap.min.js"));
fs.copyFileSync(path.join(AQUI, "../public", tema.arquivoDaFonte), path.join(saida, "assets/fonte.woff2"));
if (dados.gravacao) {
  const raiz = fs.realpathSync(path.resolve(AQUI, ".."));
  const origem = path.resolve(raiz, String(dados.gravacao.arquivo));
  if (!fs.existsSync(origem)) sair(`Não achei a gravação em ${origem}. O arquivo precisa estar na pasta gravacoes/ desta pasta de trabalho.`);
  // Só entra arquivo de gravacoes/ (o da pessoa) ou de public/demo/ (o exemplo). Um pedido adulterado não tira outro arquivo da máquina.
  const real = fs.realpathSync(origem);
  if (!["gravacoes", "public/demo"].some((p) => real.startsWith(path.join(raiz, p) + path.sep))) sair(`A gravação precisa estar na pasta gravacoes/ desta pasta de trabalho. Recebi: ${dados.gravacao.arquivo}`);
  fs.copyFileSync(real, path.join(saida, "assets/base.mp4"));
}
fs.writeFileSync(path.join(saida, "index.html"), feito.html);
fs.writeFileSync(path.join(saida, "meta.json"), JSON.stringify({ id: `${id}-${formato}`, name: `${id}-${formato}` }) + "\n");

// Conferência de borda: abre o projeto num Chrome sem janela em três instantes e grava o que passou do quadro.
const CANDIDATOS = [process.env.CHROME_PATH, "google-chrome", "chromium", "chromium-browser", "chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].filter(Boolean);
const chrome = CANDIDATOS.find((c) => { try { execFileSync(c, ["--version"], { stdio: "ignore" }); return true; } catch { return false; } });
let fora = null;
if (chrome) {
  const sonda = path.join(saida, "sonda.html");
  fs.writeFileSync(sonda, feito.html.replace("</body>", `<script>document.title = JSON.stringify([...new Set([0.25, 0.6, 0.95].flatMap((p) => window.__foraDoQuadro(p * ${feito.duracao})))]);</script></body>`));
  const dom = execFileSync(chrome, ["--headless=new", "--disable-gpu", `--window-size=${r.w},${r.h}`, "--virtual-time-budget=3000", "--dump-dom", `file://${sonda}`], { stdio: ["ignore", "pipe", "ignore"] }).toString();
  fora = JSON.parse((dom.match(/<title>(.*?)<\/title>/) || [, "[]"])[1].replace(/&quot;/g, '"'));
  fs.unlinkSync(sonda);
}
fs.writeFileSync(path.join(saida, "fora-do-quadro.json"), JSON.stringify(fora));
if (fora === null) console.log("ATENÇÃO: a conferência de borda não rodou (não achei o Chrome). Olhe um quadro do vídeo antes de entregar.");
console.log(`${id} ${formato}: projeto em ${saida} (${feito.duracao}s)`);
if (fora && fora.length) sair(`FORA DO QUADRO: ${fora.join(", ")}. Encurte esses textos e monte de novo.`, 3);
