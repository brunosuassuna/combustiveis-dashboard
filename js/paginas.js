"use strict";

// estados que têm o produto, do mais barato para o mais caro
const ranking = produto => Object.entries(D.estados)
  .filter(([, p]) => p[produto])
  .map(([uf, p]) => ({ uf, ...p[produto] }))
  .sort((a, b) => a.mediana - b.mediana);

const razao = p => p && p.etanol && p.gasolina ? p.etanol.mediana / p.gasolina.mediana : null;

function pPanorama() {
  const br = D.brasil;
  const topo = kpis(["gasolina", "etanol", "diesel_s10", "gnv"].filter(p => br[p]).map(p =>
    [PRODUTOS[p] + " no Brasil", reais(br[p].mediana), `por ${unidade(p)} · ${inteiro(br[p].postos)} postos`]));

  const lista = ranking(estado.produto);
  const barato = lista[0], caro = lista[lista.length - 1];
  const tanque = (caro.mediana - barato.mediana) * 50;
  const frase = estado.produto === "gnv"
    ? `O GNV mais barato está em <strong>${UFS[barato.uf]}</strong> e o mais caro em <strong>${UFS[caro.uf]}</strong>.`
    : `Encher um tanque de 50 litros em <strong>${UFS[caro.uf]}</strong> custa ${reais(tanque)} a mais que em <strong>${UFS[barato.uf]}</strong>.`;

  return topo + cartao(`${PRODUTOS[estado.produto]} por estado`, `${frase} Preço mediano por ${unidade(estado.produto)}.`,
    barras(lista.map(e => ({
      rotulo: `<span>${UFS[e.uf]}</span>`, valor: e.mediana, texto: reais(e.mediana), destaque: e.uf === estado.uf
    }))));
}

function pEtanol() {
  const lista = Object.entries(D.estados)
    .map(([uf, p]) => ({ uf, r: razao(p) }))
    .filter(e => e.r !== null)
    .sort((a, b) => a.r - b.r);
  const compensa = lista.filter(e => e.r <= LIMITE_ETANOL);
  const nomes = compensa.map(e => UFS[e.uf]).join(", ");

  const calculadora = cartao("Faça a conta no seu posto", "Digite os preços que você está vendo na bomba.",
    `<div class="barra"><label>Gasolina (R$)<input type="number" id="pg" step="0.01" min="0" value="${D.brasil.gasolina.mediana.toFixed(2)}"></label>
     <label>Etanol (R$)<input type="number" id="pe" step="0.01" min="0" value="${D.brasil.etanol.mediana.toFixed(2)}"></label></div>
     <p class="resposta" id="veredito"></p>`);

  return calculadora + cartao("O etanol compensa em cada estado?",
    `${compensa.length ? `Hoje compensa em ${compensa.length} de ${lista.length}: ${nomes}.` : "Hoje não compensa em nenhum estado."}
     Barras em vermelho passam do limite de 70%.`,
    barras(lista.map(e => ({
      rotulo: `<span>${UFS[e.uf]}</span>`, valor: e.r, texto: num(e.r * 100, 1) + "%",
      destaque: e.uf === estado.uf, ruim: e.r > LIMITE_ETANOL
    })), 1));
}

function veredito() {
  const g = Number(document.getElementById("pg").value), e = Number(document.getElementById("pe").value);
  const alvo = document.getElementById("veredito");
  if (!(g > 0 && e > 0)) { alvo.textContent = "Preencha os dois preços."; return; }
  const r = e / g;
  alvo.innerHTML = `<b>Abasteça com ${r <= LIMITE_ETANOL ? "etanol" : "gasolina"}</b>
    O etanol custa ${num(r * 100, 1)}% do preço da gasolina. Ele compensa até 70%.`;
}

function pCidade() {
  const cidades = D.municipios.filter(m => m.uf === estado.uf);
  if (!cidades.length) return cartao("Sem dados", "Nenhuma cidade deste estado tem postos suficientes na pesquisa.", "");
  const cidade = cidades.find(m => m.nome === estado.cidade) || cidades[0];
  estado.cidade = cidade.nome;
  const uf = D.estados[estado.uf];

  const itens = Object.keys(PRODUTOS).filter(p => cidade.produtos[p]).map(p => {
    const c = cidade.produtos[p], dif = c.mediana - uf[p].mediana;
    const comparacao = Math.abs(dif) < 0.005 ? "igual à mediana do estado"
      : `${reais(Math.abs(dif))} ${dif > 0 ? "acima" : "abaixo"} do estado`;
    return [PRODUTOS[p], reais(c.mediana), `${comparacao} · mínimo ${reais(c.min)} · ${c.postos} postos`];
  });

  const r = razao(cidade.produtos);
  const dica = r === null ? "" : cartao("Etanol ou gasolina aqui?", "Pela mediana dos postos da cidade.",
    `<p class="resposta"><b>${r <= LIMITE_ETANOL ? "Etanol" : "Gasolina"}</b>O etanol está em ${num(r * 100, 1)}% do preço da gasolina.</p>`);

  const p = estado.produto;
  const lista = cidades.filter(m => m.produtos[p]).sort((a, b) => a.produtos[p].mediana - b.produtos[p].mediana);
  const comparativo = lista.length ? cartao(`${PRODUTOS[p]}: cidades pesquisadas em ${UFS[estado.uf]}`,
    "Da mais barata para a mais cara. Clique no nome para ver a cidade.",
    barras(lista.map(m => ({
      rotulo: `<button data-cidade="${esc(m.nome)}">${esc(titulo(m.nome))}</button>`,
      valor: m.produtos[p].mediana, texto: reais(m.produtos[p].mediana), destaque: m.nome === cidade.nome
    })))) : "";

  return `<h2>${esc(titulo(cidade.nome))} — ${estado.uf}</h2>` + kpis(itens) + dica + comparativo;
}

function pEvolucao() {
  const meses = H ? Object.keys(H.meses).sort() : [];
  if (meses.length < 2) return cartao("Histórico ainda não disponível",
    "Ele é montado pelo pipeline, a partir dos arquivos mensais da ANP, na primeira execução no GitHub.", "");
  const p = estado.produto;
  const serie = (local, nome, cor) => ({
    nome, cor,
    valores: new Map(meses.filter(m => H.meses[m][local]?.[p]).map(m => [m, H.meses[m][local][p][0]]))
  });
  const series = [serie("BR", "Brasil", "--s1"), serie(estado.uf, UFS[estado.uf], "--s2")].filter(s => s.valores.size);
  if (!series.length) return cartao("Sem dados", "Este produto não tem histórico.", "");

  const br = [...series[0].valores];
  const [ini, fim] = [br[0], br[br.length - 1]];
  const v = (fim[1] / ini[1] - 1) * 100;
  const nota = `No Brasil, foi de ${reais(ini[1])} em ${mesNome(ini[0])} para ${reais(fim[1])} em ${mesNome(fim[0])}: ${v >= 0 ? "alta" : "queda"} de ${num(Math.abs(v), 1)}%.`;
  return cartao(`${PRODUTOS[p]}: preço mediano por mês`, nota, linha(meses, series));
}

function pSobre() {
  const q = D.qualidade;
  const recusadas = Object.entries(q.rejeitadas);
  return kpis([
    ["Linhas lidas", inteiro(q.linhas_lidas), "nos arquivos das últimas 4 semanas"],
    ["Linhas válidas", num(q.linhas_validas / q.linhas_lidas * 100, 2) + "%", `${inteiro(q.linhas_validas)} linhas`],
    ["Preços usados", inteiro(q.precos_por_posto), "o mais recente de cada posto e produto"],
    ["Cidades", inteiro(D.municipios.length), "com 3 postos ou mais"]
  ]) + cartao("O caminho do dado", "Roda sozinho toda segunda-feira, no GitHub Actions.",
    `<ol class="fluxo">
      <li><strong>Coleta</strong> dos CSVs no portal de dados abertos da ANP.</li>
      <li><strong>Limpeza</strong>: tipos, vírgula decimal, CNPJ e faixa de preço plausível.</li>
      <li><strong>Qualidade</strong>: se o arquivo vier fora do padrão, nada é publicado.</li>
      <li><strong>Agregação</strong>: mediana por país, estado, cidade e mês.</li>
      <li><strong>Publicação</strong> em JSON, lido por esta página.</li>
    </ol>
    <p class="nota">${recusadas.length ? "Linhas recusadas: " + recusadas.map(([m, n]) => `${m} (${inteiro(n)})`).join(", ") + "." : "Nenhuma linha recusada nesta execução."}
    ${H?.falhas?.length ? `Arquivos mensais que falharam: ${H.falhas.map(esc).join(", ")}.` : ""}</p>
    <button id="baixar">Baixar CSV por estado</button>`);
}

function baixarCsv() {
  const linhas = ["uf;produto;mediana;minimo;maximo;postos"];
  for (const [uf, produtos] of Object.entries(D.estados))
    for (const [p, r] of Object.entries(produtos))
      linhas.push([uf, p, ...[r.mediana, r.min, r.max].map(v => num(v, 3)), r.postos].join(";"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `combustiveis_${D.periodo.ate}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
