"use strict";

const $ = id => document.getElementById(id);
const PAGINAS = [pPanorama, pEtanol, pCidade, pEvolucao, pSobre];

const opcoes = (mapa, atual) => Object.entries(mapa).map(([v, r]) =>
  `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(r)}</option>`).join("");
const seletor = (id, rotulo, mapa, atual) => `<label>${rotulo}<select id="${id}">${opcoes(mapa, atual)}</select></label>`;

function filtros() {
  const partes = [];
  if (estado.aba === 0 || estado.aba === 2 || estado.aba === 3)
    partes.push(seletor("produto", "Combustível", PRODUTOS, estado.produto));
  if (estado.aba < 4)
    partes.push(seletor("uf", "Seu estado", UFS, estado.uf));
  if (estado.aba === 2) {
    const cidades = D.municipios.filter(m => m.uf === estado.uf);
    partes.push(seletor("cidade", "Cidade", Object.fromEntries(cidades.map(m => [m.nome, titulo(m.nome)])), estado.cidade));
  }
  return partes.join("");
}

function desenhar() {
  $("abas").innerHTML = ABAS.map((a, i) => `<button data-aba="${i}" aria-pressed="${i === estado.aba}">${a}</button>`).join("");
  const pagina = PAGINAS[estado.aba](); // antes dos filtros: pode ajustar a cidade escolhida
  $("filtros").innerHTML = filtros();
  $("pagina").innerHTML = pagina;
  if (estado.aba === 1) veredito();
  const q = new URLSearchParams({ aba: estado.aba, produto: estado.produto, uf: estado.uf });
  if (estado.aba === 2) q.set("cidade", estado.cidade);
  history.replaceState(null, "", "#" + q);
}

function lerEndereco() {
  const q = new URLSearchParams(location.hash.slice(1));
  const aba = Number(q.get("aba"));
  if (ABAS[aba]) estado.aba = aba;
  if (PRODUTOS[q.get("produto")]) estado.produto = q.get("produto");
  if (UFS[q.get("uf")]) estado.uf = q.get("uf");
  estado.cidade = q.get("cidade") || "";
}

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !D) return;
  if (b.dataset.aba !== undefined) { estado.aba = Number(b.dataset.aba); desenhar(); }
  else if (b.dataset.cidade !== undefined) { estado.cidade = b.dataset.cidade; desenhar(); scrollTo(0, 0); }
  else if (b.id === "baixar") baixarCsv();
});

document.addEventListener("change", e => {
  if (!["produto", "uf", "cidade"].includes(e.target.id)) return;
  estado[e.target.id] = e.target.value;
  if (e.target.id === "uf") estado.cidade = "";
  desenhar();
});

document.addEventListener("input", e => { if (e.target.id === "pg" || e.target.id === "pe") veredito(); });

document.addEventListener("pointermove", e => {
  const svg = e.target.closest?.("#grafico");
  const dica = $("dica");
  document.querySelectorAll(".cursor").forEach(c => c.style.display = "none");
  if (!svg || !serieAtual) { dica.style.display = "none"; return; }
  const { meses, series, x, W, E, Dir } = serieAtual;
  const r = svg.getBoundingClientRect();
  const px = (e.clientX - r.left) * W / r.width;
  const i = Math.max(0, Math.min(meses.length - 1, Math.round((px - E) / (W - E - Dir) * (meses.length - 1))));
  const cursor = svg.querySelector(".cursor");
  cursor.setAttribute("x1", x(i));
  cursor.setAttribute("x2", x(i));
  cursor.style.display = "";
  dica.textContent = [mesNome(meses[i]), ...series.map(s =>
    `${s.nome}: ${s.valores.has(meses[i]) ? reais(s.valores.get(meses[i])) : "—"}`)].join("\n");
  dica.style.display = "block";
  dica.style.left = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8) + "px";
  dica.style.top = e.clientY + 14 + "px";
});

async function ler(caminho) {
  const r = await fetch(caminho, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${caminho}: ${r.status}`);
  return r.json();
}

async function carregar() {
  $("pagina").innerHTML = '<div class="cartao carregando"></div>';
  try {
    D = await ler("dados/atual.json");
  } catch {
    $("status").textContent = "Não foi possível carregar os dados.";
    $("pagina").innerHTML = cartao("Dados indisponíveis",
      "Abra a página por um servidor web (como o GitHub Pages): o navegador não lê arquivos JSON direto do disco.", "");
    return;
  }
  H = await ler("dados/historico.json").catch(() => null);
  $("status").textContent = `Preços coletados entre ${dataBr(D.periodo.de)} e ${dataBr(D.periodo.ate)}.`;
  lerEndereco();
  desenhar();
}

carregar();
