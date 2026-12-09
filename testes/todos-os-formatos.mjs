#!/usr/bin/env node
// Renderiza cada par de estilo e formato, com o exemplo comum e com o exemplo de aperto (texto no limite),
// e falha se algum não sair no tamanho certo, se algo passar da borda ou se a conferência de borda não rodou.
// Uso: node testes/todos-os-formatos.mjs [id ...]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORMATOS = { "9x16": [1080, 1920], "4x5": [1080, 1350], "1x1": [1080, 1080], "16x9": [1920, 1080] };
const catalogo = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/estilos.json"), "utf8"));
const pedidos = process.argv.slice(2);
const estilos = catalogo.estilos.filter((e) => !pedidos.length || pedidos.includes(e.id));
const saida = path.join(RAIZ, "estudio/out/conferencia");
fs.mkdirSync(saida, { recursive: true });
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", DO_NOT_TRACK: "1" };
let falhas = 0;
for (const e of estilos) {
  for (const [f, [w, h]] of Object.entries(FORMATOS)) {
    for (const modo of ["demo", "aperto"]) {
      const proj = path.join(saida, `${e.id}-${f}-${modo}`);
      try {
        execFileSync("node", ["cenas/montar.mjs", e.id, "--formato", f, `--${modo}`, "--saida", proj], { cwd: path.join(RAIZ, "estudio"), stdio: "pipe" });
        const fora = JSON.parse(fs.readFileSync(path.join(proj, "fora-do-quadro.json"), "utf8"));
        if (fora === null) throw new Error("a conferência de borda não rodou (sem Chrome nesta máquina)");
        if (fora.length) throw new Error(`fora do quadro: ${fora.join(", ")}`);
        if (modo === "aperto") { console.log("  ok  ", e.id, f, "aperto"); continue; }   // o aperto só confere borda; não renderiza
        execFileSync("npx", ["hyperframes", "render", "--quality", "looks", "-w", "3", "-o", "render.mp4"], { cwd: proj, stdio: "pipe", env });
        const dim = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(proj, "render.mp4")]).toString().trim();
        if (dim !== `${w},${h}`) throw new Error(`saiu ${dim}, esperado ${w},${h}`);
        execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(e.quadro_de_conferencia ?? 3), "-i", path.join(proj, "render.mp4"), "-frames:v", "1", "-vf", "scale=-2:480", path.join(saida, `${e.id}-${f}.png`)]);
        console.log("  ok  ", e.id, f);
      } catch (err) { falhas++; console.log("  FALHA", e.id, f, modo, String(err.stderr || err.message).slice(0, 300)); }
    }
  }
}
console.log(falhas ? `${falhas} falha(s)` : `todos os ${estilos.length * 4} pares saíram`);
process.exit(falhas ? 1 : 0);
