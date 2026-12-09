#!/usr/bin/env node
// Prova do atualizador: uma pasta de trabalho da versão 1.2.0, com a cor da marca trocada, passa pelo
// atualizar-pasta.mjs e continua sendo da pessoa. Confere quatro coisas:
//   1. nada do que existia em src/, public/ e out/ mudou (o tema trocado fica idêntico);
//   2. um molde antigo ainda tira um quadro;
//   3. um estilo novo monta, e o HTML dele traz a cor trocada;
//   4. o catálogo copiado é o do pacote.
// A pasta antiga instalada (npm ci) fica guardada na pasta temporária do sistema e é reaproveitada na rodada seguinte.
// Pesado (instala duas vezes): rode fora do aplicativo. Uso: node testes/pasta-antiga.mjs
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COR = "#C81E5A";
let falhas = 0;
const ok = (cond, msg) => { if (cond) console.log("  ok  ", msg); else { console.log("  FALHA", msg); falhas++; } };
const git = (...a) => execFileSync("git", ["-C", RAIZ, ...a], { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const rodar = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });

// O -S devolve os commits em que a linha da versão entrou ou saiu: vale o que ainda TEM a versão 1.2.0 no arquivo.
// (Pegar o mais recente trazia o commit que trocou a versão, isto é, uma pasta já nova.)
const commit = git("log", "-S\"version\": \"1.2.0\"", "--format=%H", "--", ".claude-plugin/plugin.json").split("\n").filter(Boolean)
  .find((c) => /"version": "1\.2\.0"/.test(git("show", `${c}:.claude-plugin/plugin.json`)));
if (!commit) { console.log("  FALHA não achei no histórico o commit da versão 1.2.0"); process.exit(1); }
const base = path.join(os.tmpdir(), `estudio-de-video-1.2.0-${commit.slice(0, 7)}`);
if (!fs.existsSync(path.join(base, "estudio/node_modules/remotion"))) {
  console.log(`preparando a pasta da versão 1.2.0 em ${base} (npm ci, de 1 a 3 minutos)...`);
  fs.mkdirSync(base, { recursive: true });
  const tar = spawnSync("bash", ["-c", `git -C "${RAIZ}" archive ${commit} estudio | tar -x -C "${base}"`], { encoding: "utf8" });
  if (tar.status) { console.log("  FALHA não deu para tirar a pasta antiga do histórico:", tar.stderr); process.exit(1); }
  const ci = rodar("npm", ["ci"], path.join(base, "estudio"));
  if (ci.status) { console.log("  FALHA npm ci na pasta antiga:", ci.stderr.slice(-600)); process.exit(1); }
}
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "estudio-pasta-antiga-"));
const pasta = path.join(temp, "estudio");
fs.cpSync(path.join(base, "estudio"), pasta, { recursive: true, verbatimSymlinks: true });
ok(!fs.existsSync(path.join(pasta, "cenas")) && !fs.existsSync(path.join(pasta, "node_modules/hyperframes")), "a pasta tirada do histórico é mesmo a da versão 1: sem cenas/ e sem o HyperFrames");

// A pessoa trocou a cor da marca, guardou um arquivo dela em public/ e já tinha um vídeo em out/.
const tema = path.join(pasta, "src/tema.ts");
fs.writeFileSync(tema, fs.readFileSync(tema, "utf8").replace(/principal:\s*"#[0-9A-Fa-f]{6}"/, `principal: "${COR}"`));
fs.mkdirSync(path.join(pasta, "public/texturas"), { recursive: true });
fs.writeFileSync(path.join(pasta, "public/texturas/papel.jpg"), "o papel da pessoa");
fs.mkdirSync(path.join(pasta, "out"), { recursive: true });
fs.writeFileSync(path.join(pasta, "out/meu-video.txt"), "um vídeo que já estava pronto");

const retrato = () => {
  const mapa = {};
  const andar = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) andar(p); else mapa[path.relative(pasta, p)] = crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex"); } };
  for (const d of ["src", "public", "out"]) andar(path.join(pasta, d));
  return mapa;
};
const antes = retrato();

const at = rodar("node", [path.join(RAIZ, "estudio/cenas/atualizar-pasta.mjs"), pasta]);
ok(at.status === 0, `o atualizador terminou sem erro${at.status ? ": " + (at.stderr || at.stdout).slice(-400) : ""}`);
const versao = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/estilos.json"), "utf8")).versao;
ok(at.stdout.includes(`catálogo ${versao}`), `o atualizador termina dizendo a versão do catálogo (${versao})`);

const depois = retrato();
const mudou = Object.keys(antes).filter((f) => antes[f] !== depois[f]);
ok(mudou.length === 0, `nada do que existia em src/, public/ e out/ mudou${mudou.length ? ": " + mudou.slice(0, 5).join(", ") : ""}`);
ok(fs.readFileSync(tema, "utf8").includes(`principal: "${COR}"`), "o tema continua com a cor que a pessoa trocou");
const novosEmSrc = Object.keys(depois).filter((f) => f.startsWith("src" + path.sep) && !(f in antes));
ok(novosEmSrc.length === 0, `nenhum arquivo novo em src/${novosEmSrc.length ? ": " + novosEmSrc.slice(0, 5).join(", ") : ""}`);
ok(fs.existsSync(path.join(pasta, "gravacoes")) && fs.existsSync(path.join(pasta, "apoio")), "gravacoes/ e apoio/ existem");
ok(JSON.parse(fs.readFileSync(path.join(pasta, "cenas/estilos.json"), "utf8")).versao === versao, "o catálogo copiado é o do pacote");
ok(fs.existsSync(path.join(pasta, "cenas/pedido.js")), "o leitor de pedido foi copiado");
const pkg = JSON.parse(fs.readFileSync(path.join(pasta, "package.json"), "utf8")).dependencies;
ok(/^\d/.test(pkg.hyperframes || "") && /^\d/.test(pkg.gsap || ""), "hyperframes e gsap entraram no package.json com versão exata");

const antigo = rodar("npx", ["remotion", "still", "src/index.ts", "Explainer-9x16", "out/antigo.png"], pasta);
ok(antigo.status === 0 && fs.existsSync(path.join(pasta, "out/antigo.png")), `um molde antigo ainda tira um quadro${antigo.status ? ": " + (antigo.stderr || antigo.stdout).slice(-400) : ""}`);

const novo = rodar("node", ["cenas/montar.mjs", "so-letra", "--formato", "9x16", "--demo", "--saida", "out/novo"], pasta);
ok(novo.status === 0, `um estilo novo monta sem nada fora do quadro${novo.status ? " (saiu com " + novo.status + "): " + (novo.stderr || novo.stdout).slice(-400) : ""}`);
const html = fs.existsSync(path.join(pasta, "out/novo/index.html")) ? fs.readFileSync(path.join(pasta, "out/novo/index.html"), "utf8") : "";
ok(html.toLowerCase().includes(COR.toLowerCase()), "o estilo novo sai com a cor que a pessoa trocou");
const comTextura = rodar("node", ["cenas/montar.mjs", "recorte-que-conta", "--formato", "9x16", "--demo", "--saida", "out/novo-2"], pasta);
ok(comTextura.status === 0, `um estilo que usa textura monta na pasta antiga${comTextura.status ? " (saiu com " + comTextura.status + "): " + (comTextura.stderr || comTextura.stdout).slice(-300) : ""}`);

// Deu certo: a cópia de teste (uns 650 MB) sai do disco. Deu errado: fica, para olhar.
if (!falhas) fs.rmSync(temp, { recursive: true, force: true });
console.log(falhas ? `${falhas} problema(s). A pasta de teste ficou em ${temp}` : "pasta antiga: atualizada com o tema intacto");
process.exit(falhas ? 1 : 0);
