#!/usr/bin/env node
// Atualiza a pasta de trabalho de quem já usava o estúdio (a cópia de estudio/ feita na primeira vez), sem refazê-la.
// Uso: node "<pasta do plugin>/estudio/cenas/atualizar-pasta.mjs" <a sua pasta de trabalho>
//
// O que faz: copia cenas/ (o motor dos estilos), o catálogo e o leitor de pedido; acrescenta ao package.json as duas
// bibliotecas do motor; baixa o navegador que renderiza; cria gravacoes/ e apoio/; e acrescenta em public/ os arquivos
// que os estilos usam e que ainda não existem lá (texturas, a letra com serifa, a mídia de exemplo).
// O que nunca faz: mudar src/ (o seu tema e os seus moldes), sobrescrever ou apagar arquivo de public/, mexer em out/.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ORIGEM = path.resolve(AQUI, "..");
const PACOTE = path.resolve(AQUI, "../..");
const sair = (msg) => { console.error(msg); process.exit(2); };

const [maior, menor] = process.versions.node.split(".").map(Number);
if (maior < 22 || (maior === 22 && menor < 19)) sair(`Os estilos novos pedem o Node 22.19 ou mais novo, e o seu é o ${process.versions.node}. Instale a versão atual em nodejs.org e rode de novo.`);

if (!process.argv[2]) sair('Diga qual é a sua pasta de trabalho. Exemplo: node "<pasta do plugin>/estudio/cenas/atualizar-pasta.mjs" ./estudio');
const destino = path.resolve(process.argv[2]);
if (!fs.existsSync(path.join(destino, "package.json")) || !fs.existsSync(path.join(destino, "src/tema.ts"))) sair(`${destino} não parece a pasta de trabalho do estúdio: falta o package.json ou o src/tema.ts. Aponte para a pasta estudio/ que você copiou na primeira vez.`);
const catalogo = path.join(PACOTE, "catalogo/estilos.json");
if (!fs.existsSync(catalogo) || fs.realpathSync(ORIGEM) === fs.realpathSync(destino)) sair("Rode este arquivo de dentro do pacote instalado, apontando para a sua pasta de trabalho. A cópia que fica na sua pasta não sabe se atualizar sozinha.");

// 1. O motor, o catálogo e o leitor de pedido.
fs.cpSync(path.join(ORIGEM, "cenas"), path.join(destino, "cenas"), { recursive: true, force: true });
fs.copyFileSync(catalogo, path.join(destino, "cenas/estilos.json"));
fs.copyFileSync(path.join(PACOTE, "catalogo/pedido.js"), path.join(destino, "cenas/pedido.js"));

// 2. O que os estilos leem de public/: entra só o que ainda não existe. Arquivo seu com o mesmo nome fica como está.
let novos = 0;
for (const pasta of ["texturas", "fontes", "demo"]) {
  const de = path.join(ORIGEM, "public", pasta);
  if (!fs.existsSync(de)) continue;
  fs.mkdirSync(path.join(destino, "public", pasta), { recursive: true });
  for (const nome of fs.readdirSync(de)) {
    const para = path.join(destino, "public", pasta, nome);
    if (fs.existsSync(para) || !fs.statSync(path.join(de, nome)).isFile()) continue;
    fs.copyFileSync(path.join(de, nome), para);
    novos++;
  }
}

// 3. As pastas onde entram a sua gravação e as suas imagens.
for (const pasta of ["gravacoes", "apoio"]) fs.mkdirSync(path.join(destino, pasta), { recursive: true });

// 4. As duas bibliotecas do motor, na versão exata do pacote, e o navegador que renderiza.
const versoes = JSON.parse(fs.readFileSync(path.join(ORIGEM, "package.json"), "utf8")).dependencies;
const tem = JSON.parse(fs.readFileSync(path.join(destino, "package.json"), "utf8")).dependencies || {};
const faltam = ["hyperframes", "gsap"].filter((n) => tem[n] !== versoes[n] || !fs.existsSync(path.join(destino, "node_modules", n)));
const rodar = (cmd, args) => execFileSync(cmd, args, { cwd: destino, stdio: "inherit", shell: process.platform === "win32" });
if (faltam.length) {
  console.log(`Instalando ${faltam.join(" e ")} (leva de 1 a 3 minutos)...`);
  rodar("npm", ["install", "--save-exact", ...faltam.map((n) => `${n}@${versoes[n]}`)]);
}
console.log("Conferindo o navegador que renderiza (na primeira vez ele baixa cerca de 300 MB)...");
rodar("npx", ["hyperframes", "browser", "ensure"]);

const c = JSON.parse(fs.readFileSync(catalogo, "utf8"));
console.log(`Pasta atualizada: catálogo ${c.versao}, ${c.estilos.length} estilos${novos ? `, ${novos} arquivos novos em public/` : ""}. O seu tema (src/tema.ts), os seus moldes e os seus vídeos ficaram como estavam.`);
