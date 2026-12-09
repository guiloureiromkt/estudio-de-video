#!/usr/bin/env node
// Confere catalogo/estilos.json. Uso: node testes/catalogo.mjs [--completo]
// --completo exige os 58 estilos (é o portão da versão final).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const c = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/estilos.json"), "utf8"));
const TIPOS = new Set(["arquivo", "texto", "linhas", "escolha"]);
const erros = [];
const grupos = new Set(c.grupos.map((g) => g.id));
const ids = new Set();
for (const e of c.estilos) {
  const onde = `estilo ${e.id || "(sem id)"}`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id || "")) erros.push(`${onde}: id fora do padrão`);
  if (ids.has(e.id)) erros.push(`${onde}: id repetido`); ids.add(e.id);
  for (const k of ["nome", "serve", "grupo", "roteiro", "pele", "demo"]) if (!e[k]) erros.push(`${onde}: falta ${k}`);
  if (!Array.isArray(e.perguntas)) erros.push(`${onde}: falta a lista de perguntas`);
  if (!grupos.has(e.grupo)) erros.push(`${onde}: grupo desconhecido ${e.grupo}`);
  if (!fs.existsSync(path.join(RAIZ, `estudio/cenas/roteiros/${e.roteiro}.mjs`))) erros.push(`${onde}: roteiro inexistente ${e.roteiro}`);
  const vistos = new Set();
  for (const p of e.perguntas || []) {
    const q = `${onde}, pergunta ${p.id || "(sem id)"}`;
    if (!/^[a-z][a-z0-9_]*$/.test(p.id || "") || p.id === "formato") erros.push(`${q}: id inválido`);
    if (vistos.has(p.id)) erros.push(`${q}: id repetido`); vistos.add(p.id);
    if (!TIPOS.has(p.tipo)) erros.push(`${q}: tipo desconhecido ${p.tipo}`);
    if (!p.rotulo || /[:\n]/.test(p.rotulo)) erros.push(`${q}: rótulo ausente ou com dois-pontos`);
    if (!p.pergunta) erros.push(`${q}: falta o texto da pergunta`);
    if (p.tipo === "arquivo" && !p.pasta) erros.push(`${q}: pergunta de arquivo sem pasta`);
    if (p.tipo === "escolha" && !(p.opcoes || []).length) erros.push(`${q}: escolha sem opções`);
    if (p.tipo === "linhas" && !(p.max >= 1)) erros.push(`${q}: linhas sem máximo`);
    if (p.avancada && p.padrao === undefined) erros.push(`${q}: pergunta de Personalizar precisa de valor padrão`);
  }
  if ((e.serve || "").length > 110) erros.push(`${onde}: a linha "serve" passa de 110 letras`);
  if (!fs.existsSync(path.join(RAIZ, e.demo || "x"))) erros.push(`${onde}: demonstração inexistente ${e.demo}`);
  for (const f of ["4x5", "1x1", "16x9"]) if (!fs.existsSync(path.join(RAIZ, (e.demo || "").replace("-9x16.mp4", `-${f}.jpg`)))) erros.push(`${onde}: falta a imagem do formato ${f}`);
}
if (process.argv.includes("--completo") && c.estilos.length !== 58) erros.push(`o catálogo tem ${c.estilos.length} estilos, a versão final pede 58`);
if (!/^\d+\.\d+\.\d+(-[a-z0-9]+)?$/.test(c.versao || "")) erros.push("versão fora do padrão");
// A página pública dos estilos (docs/estilos.md) sai do catálogo: se o catálogo mudou e ela não, o teste acusa.
const { spawnSync } = await import("node:child_process");
if (spawnSync("node", [path.join(RAIZ, "catalogo/gerar-galeria.mjs"), "--conferir"]).status !== 0) erros.push("docs/estilos.md está diferente do catálogo: rode node catalogo/gerar-galeria.mjs");
erros.forEach((e) => console.log("  FALHA", e));
console.log(erros.length ? `${erros.length} problema(s)` : `catálogo ${c.versao}: ${c.estilos.length} estilos conferidos`);
process.exit(erros.length ? 1 : 0);
