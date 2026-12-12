"use strict";

const cartao = (nome, nota, corpo) => `<div class="cartao"><h2>${nome}</h2><p class="nota">${nota}</p>${corpo}</div>`;

const kpis = itens => `<div class="kpis">${itens.map(([r, v, n]) =>
  `<div class="cartao"><span>${r}</span><b>${v}</b><small>${n}</small></div>`).join("")}</div>`;

// itens: [{rotulo (HTML), valor, texto, destaque, ruim}] — barras a partir de zero
function barras(itens, teto) {
  const max = teto || Math.max(...itens.map(i => i.valor));
  return itens.map(i => `<div class="grupo${i.destaque ? " destaque" : ""}">${i.rotulo}
    <span><div class="${i.ruim ? "neg" : ""}" style="width:${(i.valor / max * 100).toFixed(1)}%"></div></span>
    <em>${i.texto}</em></div>`).join("");
}

let serieAtual = null; // usado pela dica do gráfico

// series: [{nome, cor, valores: Map mês->número}]
function linha(meses, series) {
  const estreito = innerWidth < 640;
  const W = estreito ? 400 : 1100, A = estreito ? 260 : 340, E = 58, Dir = 12, T = 10, B = 28;
  const todos = series.flatMap(s => meses.map(m => s.valores.get(m))).filter(v => v !== undefined);
  const min0 = Math.min(...todos), max0 = Math.max(...todos);
  const passo = [0.1, 0.2, 0.25, 0.5, 1, 2].find(p => (max0 - min0) / p <= 5) || 5;
  const min = Math.floor(min0 / passo) * passo, max = Math.max(min + passo, Math.ceil(max0 / passo) * passo);
  const x = i => E + i * (W - E - Dir) / Math.max(1, meses.length - 1);
  const y = v => T + (max - v) / (max - min) * (A - T - B);

  let s = "";
  for (let v = min; v <= max + 1e-9; v += passo)
    s += `<line x1="${E}" x2="${W - Dir}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>
      <text x="${E - 8}" y="${y(v) + 4}" text-anchor="end">${reais(v)}</text>`;
  const marcas = Math.min(estreito ? 3 : 7, meses.length);
  for (let i = 0; i < marcas; i++) {
    const j = marcas === 1 ? 0 : Math.round(i * (meses.length - 1) / (marcas - 1));
    s += `<text x="${x(j)}" y="${A - 8}" text-anchor="${i === 0 ? "start" : i === marcas - 1 ? "end" : "middle"}">${mesNome(meses[j])}</text>`;
  }
  for (const serie of series) {
    const pontos = meses.map((m, i) => serie.valores.has(m) ? `${x(i)},${y(serie.valores.get(m))}` : "").join(" ");
    s += `<polyline fill="none" stroke="var(${serie.cor})" stroke-width="2" stroke-linejoin="round" points="${pontos}"/>`;
  }
  s += `<line class="cursor" y1="${T}" y2="${A - B}" stroke="var(--muted)" style="display:none"/>`;
  serieAtual = { meses, series, x, W, E, Dir };

  const legenda = series.length > 1 ? `<div class="legenda">${series.map(s =>
    `<span><i style="background:var(${s.cor})"></i>${s.nome}</span>`).join("")}</div>` : "";
  const tabela = `<details><summary>Ver os números em tabela</summary><table><thead><tr><th>Mês</th>${
    series.map(s => `<th>${s.nome}</th>`).join("")}</tr></thead><tbody>${[...meses].reverse().map(m =>
    `<tr><td>${mesNome(m)}</td>${series.map(s => `<td>${s.valores.has(m) ? reais(s.valores.get(m)) : "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
  return `${legenda}<svg id="grafico" viewBox="0 0 ${W} ${A}" role="img" aria-label="Preço mediano por mês">${s}</svg>${tabela}`;
}
