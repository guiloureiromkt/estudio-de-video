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
ok(montar("legenda-em-tarja").codigo === 0 && !/id="mc0"/.test(fs.readFileSync(path.join(SAIDA, "projeto/index.html"), "utf8")), "estilo sem destaque não põe destaque na tela");
ok(/id="ap0"/.test(fs.readFileSync(path.join(SAIDA, "projeto/index.html"), "utf8")) === false, "estilo sem imagem de apoio não põe imagem na tela");

// Famílias lista e letra: o que cada roteiro recusa.
const lista = (await import(path.join(EST, "cenas/roteiros/lista.mjs"))).demo;
const frases = (await import(path.join(EST, "cenas/roteiros/letra.mjs"))).demo;
ok(montar("caderno").codigo === 0, "o exemplo de um estilo de lista em cartão monta e nada passa da borda");
ok(recusa(montar("caderno", { ...lista, gravacao: null }), "pede a sua gravação"), "estilo de lista em cartão sem gravação é recusado");
ok(recusa(montar("caderno", { ...lista, itens: [lista.itens[0]] }), "de 2 a 6 itens"), "lista com um item só é recusada");
ok(recusa(montar("caderno", { ...lista, gravacao: { arquivo: "public/capas/ilustra.png", duracao: 6 } }), "pasta gravacoes/"), "gravação da lista fora da pasta gravacoes/ é recusada");
ok(montar("so-letra").codigo === 0, "o exemplo de um estilo de letra monta sem gravação e nada passa da borda");
ok(recusa(montar("so-letra", { ...frases, frases: [{ texto: "Uma só" }] }), "de 2 a 8 frases"), "uma frase só é recusada");
ok(recusa(montar("so-letra", { ...frases, frases: [{ texto: "x".repeat(41) }, { texto: "ok" }] }), "mais de 40 letras"), "frase acima do limite é recusada");
ok(recusa(montar("so-letra", { ...frases, chamada: "x".repeat(25) }), "mais de 24 letras"), "chamada acima do limite é recusada");
ok(recusa(montar("so-letra", { ...frases, frases: [{ texto: "Primeira", em: 2 }, { texto: "Segunda", em: 2.1 }], gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 8 } }), "fora de hora"), "frase que entra em cima da anterior é recusada");
ok(recusa(montar("so-letra", { ...frases, gravacao: { arquivo: "../docs/galeria/Capa-9x16.png", duracao: 12 } }), "pasta gravacoes/"), "narração fora da pasta gravacoes/ é recusada");

// Roteiro moldura: o exemplo muda com a cena, por isso vem como função.
const mold = await import(path.join(EST, "cenas/roteiros/moldura.mjs"));
const cena = (c) => mold.demo({ cena: c });
ok(montar("prova-em-cima").codigo === 0, "o exemplo de um estilo de moldura monta e nada passa da borda");
ok(recusa(montar("janela-de-conversa", { ...cena("janela"), itens: [{ texto: "Um só", em: 1 }] }), "de 2 a 5 itens"), "janela de conversa com um item só é recusada");
ok(recusa(montar("janela-de-conversa", { ...cena("janela"), itens: [{ texto: "x".repeat(41), em: 1 }, { texto: "Outro", em: 2 }] }), "passa de 40 letras"), "item da janela acima do limite é recusado");
ok(recusa(montar("janela-de-conversa", { ...cena("janela"), itens: [{ texto: "Primeiro", em: 3 }, { texto: "Segundo", em: 2 }] }), "fora de hora"), "item da janela que entra antes do anterior é recusado");
ok(recusa(montar("mural", { ...cena("mural"), apoio: [{ arquivo: "public/demo/apoio-1.jpg", em: 1.3, ate: 2.2 }] }), "de 2 a 4 imagens"), "mural com uma imagem só é recusado");
ok(montar("mural", { ...cena("mural"), apoio: [] }).codigo === 0, "mural sem imagens monta com os bilhetes");
ok(recusa(montar("mural", { ...cena("mural"), marcos: [{ texto: "Cedo", em: 0.2, ate: 0.6 }] }), "depois de 1 segundo"), "mural com título e destaque no primeiro segundo é recusado");
ok(recusa(montar("faixa-no-meio", { ...cena("faixa"), titulo: null, apoio: [] }), "um título ou imagens"), "faixa no meio sem título e sem imagens é recusada");
const semRecorte = montar("fundo-trocado", { ...cena("fundo"), gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7, recortada: false }, apoio: [{ arquivo: "public/demo/apoio-1.jpg", em: 0, ate: 7 }] });
ok(semRecorte.codigo === 0 && semRecorte.texto.includes("entrou sem recorte"), "fundo trocado sem recorte monta e avisa que a pessoa sai numa moldura");
ok(recusa(montar("fundo-trocado", { ...cena("fundo"), gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7, recortada: false }, apoio: [] }), "pede a imagem de fundo"), "fundo trocado sem recorte e sem imagem de fundo é recusado");
ok(recusa(montar("fundo-trocado", { ...cena("fundo"), gravacao: { arquivo: "public/demo/rosto-neutro.mp4", duracao: 7 }, apoio: [{ arquivo: "public/capas/ilustra.png", em: 0, ate: 7 }] }), "pasta apoio/"), "imagem de fundo fora da pasta apoio/ é recusada");
ok(recusa(montar("quadro-no-escuro", { ...cena("quadro"), marcos: [{ texto: "x".repeat(15), em: 2, ate: 3 }] }), "passa de 14 letras"), "destaque do quadro acima do limite é recusado");
ok(recusa(montar("recorte-no-branco", { ...cena("recorte"), gravacao: { arquivo: "src/tema.ts", duracao: 7 } }), "pasta gravacoes/"), "gravação da moldura fora da pasta gravacoes/ é recusada");

// Recorte da pessoa (passo opcional): só mexe em gravação de gravacoes/, e sem a ferramenta instalada para e diz como seguir.
const recortar = (args, env) => { const r = spawnSync(process.execPath, ["cenas/recortar.mjs", ...args], { cwd: EST, encoding: "utf8", env: env || process.env }); return { codigo: r.status, texto: r.stdout + r.stderr }; };
const semFerramenta = { ...process.env, PATH: path.dirname(process.execPath) };
ok(recusa(recortar(["src/tema.ts", "--sobre", "claro"]), "pasta gravacoes/"), "recorte de arquivo fora da pasta gravacoes/ é recusado");
ok(recusa(recortar(["public/demo/rosto-neutro.mp4", "--sobre", "public/capas/ilustra.png"]), "pasta apoio/"), "recorte sobre imagem fora da pasta apoio/ é recusado");
ok(recusa(recortar(["public/demo/rosto-neutro.mp4"]), "--sobre"), "recorte sem dizer sobre o quê é recusado");
const semBr = recortar(["public/demo/rosto-neutro.mp4", "--sobre", "claro"], semFerramenta);
ok(semBr.codigo === 4 && semBr.texto.includes("pip install backgroundremover") && semBr.texto.includes("moldura"), "recorte sem a ferramenta instalada para, diz como instalar e que o estilo sai numa moldura");

// Famílias objeto e colagem: o que cada roteiro recusa, e as texturas que o montador leva junto.
const objeto = (await import(path.join(EST, "cenas/roteiros/objeto.mjs"))).demo;
const exemploDeColagem = (await import(path.join(EST, "cenas/roteiros/colagem.mjs"))).demo, colagem = (cena) => exemploDeColagem({ cena });
ok(montar("painel-de-partidas").codigo === 0, "o exemplo de um estilo de objeto monta sem gravação e nada passa da borda");
ok(recusa(montar("cupom", { ...objeto, frases: [{ texto: "Uma só" }] }), "de 2 a 8 frases"), "objeto com uma frase só é recusado");
ok(recusa(montar("cupom", { ...objeto, frases: [{ texto: "x".repeat(33) }, { texto: "ok" }] }), "mais de 32 letras"), "frase de objeto acima do limite é recusada");
ok(recusa(montar("planta", { ...objeto, titulo: "x".repeat(41) }), "mais de 40 letras"), "título de objeto acima do limite é recusado");
ok(recusa(montar("diagrama", { ...objeto, frases: [{ texto: "Primeira", em: 2 }, { texto: "Segunda", em: 2.1 }], gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 8 } }), "fora de hora"), "frase de objeto que entra em cima da anterior é recusada");
["papel.jpg", "figura.png"].forEach((t) => fs.rmSync(path.join(SAIDA, "projeto/assets", t), { force: true }));   // sobra de uma rodada anterior não pode fazer o teste passar
const revista = montar("recorte-de-revista");
ok(revista.codigo === 0 && ["papel.jpg", "figura.png"].every((t) => fs.existsSync(path.join(SAIDA, "projeto/assets", t))), "o recorte de revista monta e leva o papel e a figura do pacote para dentro do projeto");
ok(recusa(montar("nanquim", { ...(colagem("nanquim")), frases: [{ texto: "x".repeat(29) }, { texto: "ok" }] }), "mais de 28 letras"), "frase de colagem acima do limite é recusada");
ok(recusa(montar("nanquim", { ...(colagem("nanquim")), numero: "+120 mil" }), "só existe no estilo recorte que conta"), "número que conta fora do estilo que conta é recusado");
ok(recusa(montar("recorte-que-conta", { ...(colagem("conta")), numero: "muitos" }), "precisa ter um número"), "número que conta sem número nenhum é recusado");
ok(recusa(montar("recorte-que-conta", { ...(colagem("conta")), numero: "R$ 1.250.000,00" }), "mais de 12 letras"), "número que conta comprido demais é recusado");
ok(recusa(montar("cartaz-de-oferta", { ...(colagem("cartaz")), apoio: [{ arquivo: "public/demo/apoio-1.jpg" }] }), "só existe no estilo recorte de revista"), "imagem para recortar fora do recorte de revista é recusada");
ok(recusa(montar("recorte-de-revista", { ...(colagem("revista")), apoio: [{ arquivo: "public/capas/ilustra.png" }] }), "pasta apoio/"), "imagem para recortar fora da pasta apoio/ é recusada");
ok(montar("recorte-de-revista", { ...(colagem("revista")), apoio: [{ arquivo: "public/demo/apoio-1.jpg" }] }).codigo === 0, "o recorte de revista aceita a imagem da pessoa no lugar da figura");

// Famílias cena, bloco e vitrine: o que cada roteiro recusa.
const exCena = (await import(path.join(EST, "cenas/roteiros/cena.mjs"))).demo, exBloco = (await import(path.join(EST, "cenas/roteiros/bloco.mjs"))).demo, exVitrine = (await import(path.join(EST, "cenas/roteiros/vitrine.mjs"))).demo;
ok(montar("estrada").codigo === 0, "o exemplo de um estilo de cena monta sem gravação e nada passa da borda");
ok(recusa(montar("estrada", { ...exCena, frases: [{ texto: "Uma só" }] }), "de 2 a 8 frases"), "cena com uma frase só é recusada");
ok(recusa(montar("apresentador", { ...exCena, frases: [{ texto: "x".repeat(41) }, { texto: "ok" }] }), "mais de 40 letras"), "frase de cena acima do limite é recusada");
ok(recusa(montar("ceu-de-noite", { ...exCena, chamada: "x".repeat(25) }), "mais de 24 letras"), "chamada de cena acima do limite é recusada");
ok(recusa(montar("por-do-sol-neon", { ...exCena, frases: [{ texto: "Primeira", em: 2 }, { texto: "Segunda", em: 2.1 }], gravacao: { arquivo: "public/demo/rosto.mp4", duracao: 8 } }), "fora de hora"), "frase de cena que entra em cima da anterior é recusada");
ok(montar("cidade-de-blocos").codigo === 0, "o exemplo de um estilo de bloco monta sem gravação e nada passa da borda");
ok(recusa(montar("joguinho", { ...exBloco, frases: [{ texto: "x".repeat(33) }, { texto: "ok" }] }), "mais de 32 letras"), "frase de bloco acima do limite é recusada");
ok(recusa(montar("pixel-e-celular", { ...exBloco, titulo: "x".repeat(41) }), "mais de 40 letras"), "título de bloco acima do limite é recusado");
ok(montar("pixel-e-celular", { ...exBloco, chamada: "Comente" }).codigo === 0, "a chamada de uma palavra só monta no pixel e celular, sem a linha pequena");
ok(montar("sequencia").codigo === 0, "o exemplo da sequência monta sem gravação e nada passa da borda");
ok(recusa(montar("sequencia", { ...exVitrine, frases: exVitrine.frases.slice(0, 2) }), "de 3 a 5 frases"), "sequência com duas frases é recusada");
ok(recusa(montar("sequencia", { ...exVitrine, frases: Array.from({ length: 6 }, () => ({ texto: "Mais uma" })) }), "de 3 a 5 frases"), "sequência com seis frases é recusada");
ok(recusa(montar("sequencia", { ...exVitrine, titulo: "Um título" }), "não tem título"), "título na sequência, que não tem onde mostrar, é recusado");
ok(montar("esferas-claras").codigo === 0, "a versão clara das esferas monta com o mesmo roteiro das escuras");

console.log(falhas ? `${falhas} falha(s)` : "montador: tudo conferido");
process.exit(falhas ? 1 : 0);
