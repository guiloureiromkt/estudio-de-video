#!/usr/bin/env node
// Escreve docs/estilos.md a partir do catálogo: um quadro de cada estilo, o nome e o que ele mostra.
// Uso: node catalogo/gerar-galeria.mjs            (escreve o arquivo)
//      node catalogo/gerar-galeria.mjs --conferir (sai com 1 se o arquivo está diferente do catálogo)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const c = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/estilos.json"), "utf8"));
const POR_LINHA = 4;
const celula = (e) => `<img src="demos/${e.id}-4x5.jpg" width="192" alt="${e.nome}"><br>**${e.nome}**<br>${e.serve}<br>\`${e.id}\``;

let md = `# Os estilos

Cada quadro abaixo é um estilo de vídeo do estúdio, no tema neutro: azul onde vai a cor principal da sua marca, verde onde vai a secundária, e um boneco onde vai o seu rosto. Todos saem em quatro formatos (9:16, 4:5, 1:1 e 16:9); o quadro mostra o 4:5. O vídeo de demonstração de cada um, em pé, está na pasta \`docs/demos/\`, com o nome do identificador (por exemplo \`docs/demos/${c.estilos[0].id}-9x16.mp4\`).

Para fazer um vídeo, peça ao Claude: *quero um vídeo no estilo ${c.estilos[0].nome}*. Ele faz as perguntas daquele estilo e monta. Os dez moldes da primeira versão estão na [galeria dos moldes clássicos](galeria.md).

Catálogo ${c.versao}, com ${c.estilos.length} estilos. Este arquivo é escrito por \`node catalogo/gerar-galeria.mjs\`; não edite à mão.
`;
for (const g of c.grupos) {
  const estilos = c.estilos.filter((e) => e.grupo === g.id);
  md += `\n## ${g.nome} (${estilos.length})\n\n| ${" |".repeat(POR_LINHA)}\n|${"---|".repeat(POR_LINHA)}\n`;
  for (let i = 0; i < estilos.length; i += POR_LINHA) {
    const linha = estilos.slice(i, i + POR_LINHA).map(celula);
    while (linha.length < POR_LINHA) linha.push(" ");
    md += `| ${linha.join(" | ")} |\n`;
  }
}
const arquivo = path.join(RAIZ, "docs/estilos.md");
if (process.argv.includes("--conferir")) {
  const igual = fs.existsSync(arquivo) && fs.readFileSync(arquivo, "utf8") === md;
  console.log(igual ? "docs/estilos.md confere com o catálogo" : "docs/estilos.md está diferente do catálogo: rode node catalogo/gerar-galeria.mjs");
  process.exit(igual ? 0 : 1);
}
fs.writeFileSync(arquivo, md);
console.log(`docs/estilos.md escrito: ${c.estilos.length} estilos`);
