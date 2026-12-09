#!/usr/bin/env node
// Lê um pedido da tela de escolha e diz o que fazer com ele. Uso, de dentro da pasta de trabalho:
//   node cenas/ler-pedido.mjs pedido.txt        (ou o texto do pedido pela entrada padrão)
// Imprime um JSON com o estilo, o formato, as respostas, o roteiro, o preparo do roteiro (como preencher o dados.json)
// e onde o vídeo deve sair. Sai com 2, e uma frase para dizer à pessoa, quando o pedido não pode ser atendido nesta pasta.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const sair = (msg) => { console.error(msg); process.exit(2); };
const achar = (nome) => [path.join(AQUI, nome), path.join(AQUI, "../../catalogo", nome)].find((p) => fs.existsSync(p));
const ATUALIZE = 'Para atualizar: rode "claude plugin marketplace update estudio-de-video && claude plugin update video@estudio-de-video" no terminal, feche e abra o Claude Code e peça ao Claude "atualize a minha pasta do estúdio de vídeo".';

const catalogo = JSON.parse(fs.readFileSync(achar("estilos.json"), "utf8"));
const { lerPedido } = createRequire(import.meta.url)(achar("pedido.js"));
const texto = fs.readFileSync(process.argv[2] || 0, "utf8").replace(/^﻿/, "").trim();

let cab;
try { cab = lerPedido(texto); } catch (e) { sair(e.message); }
// O primeiro número da versão é a versão do formato do pedido: pedido de número maior que o da pasta não se lê aqui.
const maior = (v) => parseInt(String(v).split(".")[0], 10);
if (!(maior(cab.versao) <= maior(catalogo.versao))) sair(`O seu pacote está numa versão anterior à da tela (o pedido é do catálogo ${cab.versao || "sem número"}, e esta pasta tem o ${catalogo.versao}). ${ATUALIZE}`);
const estilo = catalogo.estilos.find((e) => e.id === cab.id);
if (!estilo) sair(`O seu pacote está numa versão anterior à da tela: o estilo "${cab.id}" não está no catálogo ${catalogo.versao} desta pasta. ${ATUALIZE}`);

let lido;
try { lido = lerPedido(texto, estilo); } catch (e) { sair(e.message); }
if (!["9x16", "4x5", "1x1", "16x9"].includes(lido.formato)) sair(`O pedido veio com o formato "${lido.formato}". Os formatos são 9x16, 4x5, 1x1 e 16x9.`);
const faltam = estilo.perguntas.filter((p) => p.obrigatoria && !(p.id in lido.respostas)).map((p) => p.rotulo);
if (faltam.length) sair(`O pedido veio sem resposta para: ${faltam.join(", ")}. Pergunte só isso à pessoa e siga.`);

const roteiro = await import(`./roteiros/${estilo.roteiro}.mjs`);
console.log(JSON.stringify({
  versao: lido.versao, id: estilo.id, nome: estilo.nome, formato: lido.formato, roteiro: estilo.roteiro,
  respostas: lido.respostas,
  preparo: roteiro.preparo,
  projeto: `out/${estilo.id}-${lido.formato}`,
  saida: `out/${estilo.id}-${lido.formato}.mp4`,
  quadro_de_conferencia: estilo.quadro_de_conferencia ?? 3,
}, null, 2));
