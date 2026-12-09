#!/usr/bin/env node
// Prova do montador de cenas: o que ele aceita e o que ele recusa antes de montar. Não renderiza nada.
// O que importa aqui é a guarda de pasta: um pedido alterado não pode puxar outro arquivo da máquina para dentro do vídeo.
// Uso: node testes/montador.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EST = path.join(RAIZ, "estudio"), SAIDA = path.join(EST, "out/teste-montador");
fs.mkdirSync(SAIDA, { recursive: true });
let falhas = 0;
const ok = (cond, msg) => { if (cond) console.log("  ok  ", msg); else { console.log("  FALHA", msg); falhas++; } };
const { demo } = await import(path.join(EST, "cenas/roteiros/fala.mjs"));
const montar = (id, dados) => {
  const args = ["cenas/montar.mjs", id, "--formato", "1x1", "--saida", path.join(SAIDA, "projeto")];
  if (dados) { fs.writeFileSync(path.join(SAIDA, "dados.json"), JSON.stringify(dados)); args.push("--dados", path.join(SAIDA, "dados.json")); } else args.push("--demo");
  const r = spawnSync("node", args, { cwd: EST, encoding: "utf8" });
  return { codigo: r.status, texto: r.stdout + r.stderr };
};
const recusa = (r, trecho) => r.codigo === 2 && r.texto.includes(trecho);

ok(montar("palavra-gigante").codigo === 0, "o exemplo de um estilo de fala monta e nada passa da borda");
ok(montar("palavra-gigante", { ...demo, apoio: [] }).codigo === 0, "o mesmo estilo monta sem imagem de apoio");

// Imagem de apoio: só de apoio/ (a da pessoa) ou de public/demo/ (a de exemplo), e só imagem.
ok(recusa(montar("palavra-gigante", { ...demo, apoio: [{ arquivo: "public/capas/ilustra.png", em: 2, ate: 3 }] }), "pasta apoio/"), "imagem de apoio fora da pasta apoio/ é recusada");
ok(recusa(montar("palavra-gigante", { ...demo, apoio: [{ arquivo: "../docs/galeria/Capa-9x16.png", em: 2, ate: 3 }] }), "pasta apoio/"), "imagem de apoio com caminho para fora do estúdio é recusada");
ok(recusa(montar("palavra-gigante", { ...demo, apoio: [{ arquivo: "public/demo/rosto.mp4", em: 2, ate: 3 }] }), "jpg, png ou webp"), "arquivo de apoio que não é imagem é recusado");
const pastaApoio = path.join(EST, "apoio"), criei = !fs.existsSync(pastaApoio), atalho = path.join(pastaApoio, "teste-do-montador.jpg");
try {
  if (criei) fs.mkdirSync(pastaApoio);
  fs.symlinkSync(path.join(RAIZ, "README.md"), atalho);
  ok(recusa(montar("palavra-gigante", { ...demo, apoio: [{ arquivo: "apoio/teste-do-montador.jpg", em: 2, ate: 3 }] }), "pasta apoio/"), "atalho dentro de apoio/ que aponta para fora é recusado");
} finally { fs.rmSync(atalho, { force: true }); if (criei) fs.rmdirSync(pastaApoio); }

// Gravação: a mesma guarda.
ok(recusa(montar("palavra-gigante", { ...demo, gravacao: { arquivo: "src/tema.ts", duracao: 7 } }), "pasta gravacoes/"), "gravação fora da pasta gravacoes/ é recusada");

// O que o roteiro recusa com frase que a pessoa entende.
const com = (k, v) => ({ ...demo, [k]: v });
ok(recusa(montar("palavra-gigante", com("legendas", [{ texto: "Um bloco de legenda comprido demais", em: 1, ate: 2 }])), "passa de 24 letras"), "bloco de legenda acima do limite é recusado");
ok(recusa(montar("palavra-gigante", com("legendas", [{ texto: "Fora do tempo", em: 6.5, ate: 9 }])), "não cabe na gravação"), "trecho que passa do fim da gravação é recusado");
ok(recusa(montar("palavra-gigante", com("marcos", [{ texto: "12 mil", em: 0.3, ate: 1 }])), "depois de 1 segundo"), "destaque em cima do título é recusado");
ok(recusa(montar("foto-por-cima", com("pontos", ["Um ponto só"])), "2 ou 3 pontos"), "tela de fecho com um ponto só é recusada");
ok(recusa(montar("figurinhas", com("enquete", { opcoes: ["só uma"], em: 3.8, ate: 5 })), "2 opções"), "enquete com uma opção só é recusada");

// O que a pele não usa, o roteiro ignora: um pedido com destaque num estilo sem destaque monta do mesmo jeito.
ok(montar("legenda-na-caixa").codigo === 0 && !/id="mc0"/.test(fs.readFileSync(path.join(SAIDA, "projeto/index.html"), "utf8")), "estilo sem destaque não põe destaque na tela");
ok(/id="ap0"/.test(fs.readFileSync(path.join(SAIDA, "projeto/index.html"), "utf8")) === false, "estilo sem imagem de apoio não põe imagem na tela");

console.log(falhas ? `${falhas} falha(s)` : "montador: tudo conferido");
process.exit(falhas ? 1 : 0);
