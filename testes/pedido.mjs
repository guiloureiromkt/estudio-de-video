#!/usr/bin/env node
// Prova do pedido: o texto sai letra por letra como combinado, e o que foi escrito se lê de volta igual.
// Com --render, roda de verdade um pedido por roteiro de cena (é o portão de cada publicação). Uso: node testes/pedido.mjs --render [roteiro ...]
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

// O leitor de pedido da pasta de trabalho (cenas/ler-pedido.mjs): o que o Claude roda quando um pedido chega colado.
{
  const { spawnSync } = await import("node:child_process");
  const fsL = await import("node:fs");
  const cat = JSON.parse(fsL.readFileSync(new URL("../catalogo/estilos.json", import.meta.url), "utf8"));
  const ler = (pedido) => spawnSync("node", [new URL("../estudio/cenas/ler-pedido.mjs", import.meta.url).pathname], { input: pedido, encoding: "utf8" });
  const e0 = cat.estilos.find((e) => e.id === "so-letra");
  const bom = montarPedido(cat.versao, e0, { formato: "1x1", frases: "Uma ideia só\nAbra pela dor", chamada: "Comente ROTEIRO" });
  const r1 = ler(bom), j = r1.status === 0 ? JSON.parse(r1.stdout) : {};
  ok(r1.status === 0 && j.id === "so-letra" && j.formato === "1x1" && j.roteiro === "letra" && j.respostas.frases.length === 2 && j.saida === "out/so-letra-1x1.mp4" && /frases/.test(j.preparo || ""), "o leitor devolve estilo, formato, respostas, preparo do roteiro e onde o vídeo sai");
  const [maior, ...resto] = cat.versao.split(".");
  const r2 = ler(bom.replace(`catálogo ${cat.versao}`, `catálogo ${Number(maior) + 1}.${resto.join(".")}`));
  ok(r2.status === 2 && /versão anterior à da tela/.test(r2.stderr) && /claude plugin update/.test(r2.stderr), "pedido de versão maior que a da pasta é recusado com a frase de atualizar, mesmo com o estilo no catálogo");
  const r3 = ler(bom.replace("Estilo: so-letra", "Estilo: estilo-que-ainda-nao-chegou"));
  ok(r3.status === 2 && /versão anterior à da tela/.test(r3.stderr), "estilo que não está no catálogo da pasta é recusado com a frase de atualizar");
  ok(ler("Oi, faz um vídeo para mim?").status === 2, "texto que não é pedido é recusado");
  const r5 = ler(bom.replace(/Frases:\n(  - .*\n)+/, ""));
  ok(r5.status === 2 && /Frases/.test(r5.stderr), "pedido sem uma resposta obrigatória é recusado dizendo qual falta");
}
if (!process.argv.includes("--render")) process.exit(falhas ? 1 : 0);

// A rodada de verdade: para um estilo de cada roteiro do catálogo, o pedido é escrito com respostas de exemplo, lido de
// volta, vira o dados.json que o preparo do roteiro pede, e o vídeo sai. No lugar da gravação entra a silhueta de exemplo
// do pacote, e os tempos da fala são os do exemplo (aqui ninguém transcreve nada). Pesado: rode fora do aplicativo.
const { execFileSync } = await import("node:child_process");
const fs = await import("node:fs");
const path = await import("node:path");
const { fileURLToPath } = await import("node:url");
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EST = path.join(RAIZ, "estudio");
const catalogo = JSON.parse(fs.readFileSync(path.join(RAIZ, "catalogo/estilos.json"), "utf8"));
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", DO_NOT_TRACK: "1" };
const postos = [];   // o que o teste põe em gravacoes/ e apoio/ e tira no fim
const por = (de, para) => { fs.mkdirSync(path.dirname(path.join(EST, para)), { recursive: true }); fs.copyFileSync(path.join(EST, de), path.join(EST, para)); postos.push(para); };
// Depois de --render podem vir nomes de roteiro, para rodar só esses.
const so = process.argv.slice(process.argv.indexOf("--render") + 1);
const umPorRoteiro = [...new Map(catalogo.estilos.map((e) => [e.roteiro, e]).reverse()).values()].reverse().filter((e) => !so.length || so.includes(e.roteiro));
if (!umPorRoteiro.length) { console.log("  FALHA nenhum roteiro com esse nome no catálogo:", so.join(", ")); process.exit(1); }
console.log(`render: ${umPorRoteiro.length} roteiros (${umPorRoteiro.map((e) => e.roteiro).join(", ")})`);
for (const e of umPorRoteiro) {
  try {
    const roteiro = await import(path.join(EST, "cenas/roteiros", `${e.roteiro}.mjs`));
    const demo = structuredClone(typeof roteiro.demo === "function" ? roteiro.demo(e.pele, "9x16") : roteiro.demo);
    // 1. As respostas de quem preenche a tela, tiradas do exemplo do roteiro.
    const resp = { formato: "9x16" };
    for (const p of e.perguntas) {
      if (p.id === "gravacao") { por(demo.gravacao.arquivo, "gravacoes/exemplo-do-teste.mp4"); resp.gravacao = "exemplo-do-teste.mp4"; }
      else if (p.tipo === "linhas" && Array.isArray(demo[p.id])) resp[p.id] = demo[p.id].map((x) => x.texto).join("\n");
      else if ((p.id === "titulo" || p.id === "chamada") && demo[p.id] && (p.tipo === "texto" || p.aceita_texto)) resp[p.id] = demo[p.id];
    }
    // 2. O pedido vai e volta.
    const pedido = montarPedido(catalogo.versao, e, resp);
    const lido = lerPedido(pedido, e);
    if (lido.id !== e.id || lido.formato !== "9x16") throw new Error("o pedido não se leu de volta");
    // 3. O dados.json, como o preparo manda: o que o pedido respondeu por cima dos tempos do exemplo.
    const dados = demo, R = lido.respostas;
    for (const k of ["titulo", "chamada"]) if (k in R && R[k] !== "automático") dados[k] = R[k] === "sem título" ? null : R[k];
    for (const k of ["frases", "itens"]) if (Array.isArray(R[k])) dados[k] = R[k].map((texto, i) => ({ ...(demo[k][i] || {}), texto }));
    if (R.gravacao) dados.gravacao.arquivo = R.gravacao;
    if (R.apoio === "sem imagens") delete dados.apoio;
    else (dados.apoio || []).forEach((a, i) => { const para = `apoio/exemplo-do-teste-${i + 1}${path.extname(a.arquivo)}`; por(a.arquivo, para); a.arquivo = para; });
    // 4. Montar e renderizar, como a instrução manda.
    const proj = path.join(EST, "out", `${e.id}-9x16`);
    fs.mkdirSync(proj, { recursive: true });
    fs.writeFileSync(path.join(proj, "dados.json"), JSON.stringify(dados, null, 2) + "\n");
    execFileSync("node", ["cenas/montar.mjs", e.id, "--formato", "9x16", "--dados", path.join(proj, "dados.json"), "--saida", proj], { cwd: EST, stdio: "pipe" });
    fs.rmSync(path.join(proj, "render.mp4"), { force: true });   // um vídeo de rodada anterior não pode passar por este
    execFileSync("npx", ["hyperframes", "render", "--quality", "looks", "-w", "3", "-o", "render.mp4"], { cwd: proj, stdio: "pipe", env });
    const sonda = (faixa) => execFileSync("ffprobe", ["-v", "error", "-select_streams", faixa, "-show_entries", "stream=codec_type,width,height", "-of", "csv=p=0", path.join(proj, "render.mp4")]).toString().trim();
    const video = sonda("v:0"), som = sonda("a:0");
    ok(video === "video,1080,1920", `${e.roteiro}: o pedido de ${e.id} virou vídeo de 1080 por 1920${video === "video,1080,1920" ? "" : " (saiu " + video + ")"}`);
    if (R.gravacao) ok(som.startsWith("audio"), `${e.roteiro}: o vídeo de ${e.id} saiu com o som da gravação`);
  } catch (err) { ok(false, `${e.roteiro}: ${e.id} ${String(err.stderr || err.message).slice(0, 400)}`); }
}
for (const f of new Set(postos)) fs.rmSync(path.join(EST, f), { force: true });
console.log(falhas ? `${falhas} problema(s)` : `pedido: ${umPorRoteiro.length} roteiros renderizados de verdade`);
process.exit(falhas ? 1 : 0);
