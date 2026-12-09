// Monta o texto do pedido e lê um pedido de volta. Função pura: as mesmas respostas dão sempre o mesmo texto.
(function (raiz) {
  var FORMATOS = ["9x16", "4x5", "1x1", "16x9"];
  var CABECA = "PEDIDO DO ESTÚDIO DE VÍDEO · catálogo ";
  function uma(v) { return String(v == null ? "" : v).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim(); }
  function varias(v) { return String(v == null ? "" : v).split(/\r?\n/).map(uma).filter(Boolean); }
  function erro(p, msg) { var e = new Error(msg); e.pergunta = p ? p.id : "formato"; return e; }

  function montarPedido(versao, estilo, r) {
    var formato = uma(r.formato);
    if (FORMATOS.indexOf(formato) < 0) throw erro(null, "Escolha um dos quatro formatos.");
    var linhas = [CABECA + versao, "Estilo: " + estilo.id, "Formato: " + formato], temGravacao = false;
    estilo.perguntas.forEach(function (p) {
      var bruto = r[p.id] === undefined || r[p.id] === "" ? p.padrao : r[p.id];
      if (p.tipo === "linhas") {
        var ls = varias(bruto);
        if (!ls.length && !p.obrigatoria) return;
        if (ls.length < (p.min || 1)) throw erro(p, p.rotulo + ": escreva pelo menos " + (p.min || 1) + " linhas.");
        if (ls.length > p.max) throw erro(p, p.rotulo + ": no máximo " + p.max + " linhas.");
        ls.forEach(function (l) { if (p.limite && l.length > p.limite) throw erro(p, p.rotulo + ": cada linha com até " + p.limite + " letras."); });
        linhas.push(p.rotulo + ":"); ls.forEach(function (l) { linhas.push("  - " + l); });
        return;
      }
      var v = uma(bruto);
      if (!v) { if (p.obrigatoria) throw erro(p, p.rotulo + ": falta responder."); return; }
      if (p.tipo === "arquivo") {
        if (/[\/\\]|^\./.test(v)) throw erro(p, "Escreva só o nome do arquivo, sem pasta.");
        if (v.length > 120) throw erro(p, p.rotulo + ": o nome do arquivo tem até 120 letras.");
        v = p.pasta + "/" + v; if (p.pasta === "gravacoes") temGravacao = true;
      }
      if (p.tipo === "escolha" && p.opcoes.indexOf(v) < 0 && !p.aceita_texto) throw erro(p, p.rotulo + ": escolha uma das opções.");
      if (p.limite && p.tipo !== "arquivo" && v.length > p.limite) throw erro(p, p.rotulo + ": até " + p.limite + " letras.");
      linhas.push(p.rotulo + ": " + v);
    });
    linhas.push("", "Faça este vídeo com a skill video:estilos, seguindo o estilo pelo identificador acima.");
    linhas.push((temGravacao ? "A gravação está na pasta gravacoes/ desta pasta de trabalho. " : "") + "Não pergunte de novo o que já está respondido aqui.");
    linhas.push("Entregue em out/" + estilo.id + "-" + formato + ".mp4 e me mostre um quadro do resultado antes de dizer que terminou.");
    return linhas.join("\n");
  }

  // Lê o cabeçalho de um pedido (antes da linha em branco). Com o estilo do catálogo, devolve as respostas pelo id da pergunta.
  function lerPedido(texto, estilo) {
    var cab = String(texto).replace(/\r/g, "").split("\n\n")[0].split("\n");
    if (cab[0].indexOf(CABECA) !== 0) throw new Error("Isto não é um pedido do estúdio de vídeo.");
    var saida = { versao: cab[0].slice(CABECA.length).trim(), id: "", formato: "", respostas: {} }, porRotulo = {}, atual = null;
    cab.slice(1).forEach(function (l) {
      if (l.indexOf("  - ") === 0 && atual) { porRotulo[atual].push(l.slice(4)); return; }
      var i = l.indexOf(":"); if (i < 0) return;
      var k = l.slice(0, i), v = l.slice(i + 1).trim();
      if (k === "Estilo") saida.id = v; else if (k === "Formato") saida.formato = v;
      else if (v === "") { porRotulo[k] = []; atual = k; } else { porRotulo[k] = v; atual = null; }
    });
    if (estilo) estilo.perguntas.forEach(function (p) {
      if (!(p.rotulo in porRotulo)) return;
      var v = porRotulo[p.rotulo];
      // quem lê não confia em quem escreveu: o pedido chega colado, e pode ter sido alterado no caminho
      if (p.tipo === "arquivo" && (typeof v !== "string" || v.indexOf(p.pasta + "/") !== 0 || /[\/\\]|^\./.test(v.slice(p.pasta.length + 1)))) throw erro(p, p.rotulo + ": o arquivo precisa estar na pasta " + p.pasta + "/.");
      if (p.tipo === "arquivo" && v.length > p.pasta.length + 121) throw erro(p, p.rotulo + ": o nome do arquivo tem até 120 letras.");
      saida.respostas[p.id] = v;
    });
    else saida.respostas = porRotulo;
    return saida;
  }
  var api = { montarPedido: montarPedido, lerPedido: lerPedido, FORMATOS: FORMATOS };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else { raiz.montarPedido = montarPedido; raiz.lerPedido = lerPedido; }
})(typeof window !== "undefined" ? window : this);
