#!/usr/bin/env node
// Prova do pedido: o texto sai letra por letra como combinado, e o que foi escrito se lê de volta igual.
// Com --render, roda de verdade um pedido por roteiro de cena (é o portão de cada publicação).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { montarPedido, lerPedido } = require("../catalogo/pedido.js");
let falhas = 0;
const ok = (cond, msg) => { if (cond) console.log("  ok  ", msg); else { console.log("  FALHA", msg); falhas++; } };
const recusa = (f) => { try { f(); return false; } catch { return true; } };
const estilo = { id: "lista-na-fala", perguntas: [
  { id: "gravacao", tipo: "arquivo", rotulo: "Gravação", pasta: "gravacoes", obrigatoria: true },
  { id: "titulo", tipo: "escolha", rotulo: "Título", opcoes: ["automático", "sem título"], aceita_texto: true, limite: 60, obrigatoria: true },
  { id: "itens", tipo: "linhas", rotulo: "Itens", min: 2, max: 6, limite: 28, obrigatoria: true },
  { id: "chamada", tipo: "texto", rotulo: "Chamada final", limite: 24 },
  { id: "legenda", tipo: "escolha", rotulo: "Legenda", opcoes: ["com legenda", "sem legenda"], padrao: "com legenda", avancada: true } ] };
const r = { formato: "4x5", gravacao: "minha fala.mp4", titulo: "automático", itens: "Abrir com oi\nTexto pequeno\n\nCâmera parada", chamada: "" };
const esperado = `PEDIDO DO ESTÚDIO DE VÍDEO · catálogo 2.0.0-a
Estilo: lista-na-fala
Formato: 4x5
Gravação: gravacoes/minha fala.mp4
Título: automático
Itens:
  - Abrir com oi
  - Texto pequeno
  - Câmera parada
Legenda: com legenda

Faça este vídeo com a skill video:estilos, seguindo o estilo pelo identificador acima.
A gravação está na pasta gravacoes/ desta pasta de trabalho. Não pergunte de novo o que já está respondido aqui.
Entregue em out/lista-na-fala-4x5.mp4 e me mostre um quadro do resultado antes de dizer que terminou.`;
const texto = montarPedido("2.0.0-a", estilo, r);
ok(texto === esperado, "o pedido sai letra por letra como combinado");
ok(texto === montarPedido("2.0.0-a", estilo, { ...r }), "as mesmas respostas dão o mesmo texto");
const lido = lerPedido(texto, estilo);
ok(lido.versao === "2.0.0-a" && lido.id === "lista-na-fala" && lido.formato === "4x5", "o pedido se lê de volta: versão, estilo e formato");
ok(lido.respostas.gravacao === "gravacoes/minha fala.mp4" && lido.respostas.itens.length === 3 && lido.respostas.legenda === "com legenda" && !("chamada" in lido.respostas), "o pedido se lê de volta: respostas");
const soTexto = montarPedido("2.0.0-a", { id: "letra-cheia", perguntas: [{ id: "frase", tipo: "texto", rotulo: "Frase", obrigatoria: true }] }, { formato: "16x9", frase: "Uma frase" });
ok(!/gravacoes\//.test(soTexto) && /Frase: Uma frase/.test(soTexto), "estilo só com texto não fala de gravação");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, gravacao: "../../etc/passwd" })), "nome de arquivo com caminho é recusado");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, gravacao: "" })), "resposta obrigatória vazia é recusada");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, gravacao: "a".repeat(121) + ".mp4" })), "nome de arquivo com mais de 120 letras é recusado");
ok(recusa(() => lerPedido(texto.replace("gravacoes/minha fala.mp4", "gravacoes/" + "a".repeat(121) + ".mp4"), estilo)), "pedido colado com nome de arquivo gigante é recusado na leitura");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, formato: "3x4" })), "formato fora dos quatro é recusado");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, itens: "Só um" })), "lista com menos linhas que o mínimo é recusada");
ok(recusa(() => montarPedido("2.0.0-a", estilo, { ...r, itens: "Um\nUma linha com muito mais de vinte e oito letras" })), "linha acima do limite é recusada");
ok(recusa(() => lerPedido(texto.replace("gravacoes/minha fala.mp4", "gravacoes/../../segredo.txt"), estilo)), "pedido alterado, com caminho para fora da pasta, é recusado na leitura");
ok(montarPedido("2.0.0-a", estilo, { ...r, titulo: "Linha um\nEstilo: outro" }).split("\n").filter((l) => l.startsWith("Estilo:")).length === 1, "quebra de linha numa resposta de uma linha não cria linha nova no pedido");
if (!process.argv.includes("--render")) process.exit(falhas ? 1 : 0);
console.log("  FALHA --render: a rodada de verdade, um pedido por roteiro, entra no portão da publicação e ainda não existe");
process.exit(1);
