"use strict";

const ABAS = ["Panorama", "Etanol ou gasolina", "Minha cidade", "Evolução", "Sobre os dados"];
const PRODUTOS = {
  gasolina: "Gasolina", aditivada: "Gasolina aditivada", etanol: "Etanol",
  diesel: "Diesel", diesel_s10: "Diesel S10", gnv: "GNV"
};
const UFS = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais",
  MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará", PB: "Paraíba", PE: "Pernambuco",
  PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RO: "Rondônia",
  RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo",
  TO: "Tocantins"
};
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const LIMITE_ETANOL = 0.7; // o etanol rende cerca de 70% do que rende a gasolina

const estado = { aba: 0, produto: "gasolina", uf: "SP", cidade: "" };
let D = null; // atual.json
let H = null; // historico.json (pode não existir ainda)

const num = (v, casas = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const inteiro = v => v.toLocaleString("pt-BR");
const reais = v => "R$ " + num(v);
const unidade = p => p === "gnv" ? "m³" : "litro";
const dataBr = iso => iso.slice(0, 10).split("-").reverse().join("/");
const mesNome = m => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const titulo = t => t.toLowerCase().replace(/(^|[\s'-])(?!d[aeo]s?\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
