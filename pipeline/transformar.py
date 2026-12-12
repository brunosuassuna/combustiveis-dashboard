"""Limpeza das linhas da ANP e agregações. Funções puras, sem rede nem disco."""

import csv
import io
from collections import Counter, defaultdict
from datetime import datetime
from statistics import median

PRODUTOS = {
    "GASOLINA": "gasolina",
    "GASOLINA ADITIVADA": "aditivada",
    "ETANOL": "etanol",
    "DIESEL": "diesel",
    "DIESEL S10": "diesel_s10",
    "GNV": "gnv",
}
COLUNAS = (
    "Estado - Sigla",
    "Municipio",
    "CNPJ da Revenda",
    "Produto",
    "Data da Coleta",
    "Valor de Venda",
)
FAIXA = (1.0, 15.0)  # preço plausível em R$ por litro ou m³


def ler_csv(conteudo):
    """Lê o CSV da ANP (separado por ';'), em UTF-8 ou Latin-1."""
    try:
        texto = conteudo.decode("utf-8-sig")
    except UnicodeDecodeError:
        texto = conteudo.decode("latin-1")
    leitor = csv.DictReader(io.StringIO(texto), delimiter=";")
    faltando = [c for c in COLUNAS if c not in (leitor.fieldnames or [])]
    if faltando:
        raise ValueError(f"colunas ausentes no arquivo: {', '.join(faltando)}")
    return list(leitor)


def limpar(linhas):
    """Converte tipos e separa o que não serve. Devolve (registros, rejeitados)."""
    registros = []
    rejeitados = Counter()
    for linha in linhas:
        produto = PRODUTOS.get((linha["Produto"] or "").strip().upper())
        if not produto:
            rejeitados["produto desconhecido"] += 1
            continue
        uf = (linha["Estado - Sigla"] or "").strip().upper()
        municipio = (linha["Municipio"] or "").strip().upper()
        posto = "".join(c for c in linha["CNPJ da Revenda"] or "" if c.isdigit())
        if len(uf) != 2 or not municipio or not posto:
            rejeitados["identificação incompleta"] += 1
            continue
        try:
            data = datetime.strptime(linha["Data da Coleta"].strip(), "%d/%m/%Y").date()
            preco = float(linha["Valor de Venda"].strip().replace(",", "."))
        except (ValueError, AttributeError):
            rejeitados["data ou preço ilegível"] += 1
            continue
        if not FAIXA[0] <= preco <= FAIXA[1]:
            rejeitados["preço fora da faixa"] += 1
            continue
        registros.append((uf, municipio, posto, produto, data, preco))
    return registros, rejeitados


def mais_recente_por_posto(registros):
    """Um preço por posto e produto: o da coleta mais recente."""
    ultimos = {}
    for r in registros:
        chave = (r[2], r[3])
        if chave not in ultimos or r[4] > ultimos[chave][4]:
            ultimos[chave] = r
    return list(ultimos.values())


def resumo(precos):
    return {
        "mediana": round(median(precos), 3),
        "min": round(min(precos), 3),
        "max": round(max(precos), 3),
        "postos": len(precos),
    }


def agregar(registros, minimo_postos=3):
    """Resumo por país, estado e município."""
    brasil = defaultdict(list)
    estados = defaultdict(lambda: defaultdict(list))
    municipios = defaultdict(lambda: defaultdict(list))
    for uf, municipio, _, produto, _, preco in registros:
        brasil[produto].append(preco)
        estados[uf][produto].append(preco)
        municipios[(uf, municipio)][produto].append(preco)

    lista = []
    for (uf, municipio), produtos in sorted(municipios.items()):
        # com poucos postos a mediana não representa a cidade
        validos = {p: resumo(v) for p, v in produtos.items() if len(v) >= minimo_postos}
        if validos:
            lista.append({"uf": uf, "nome": municipio, "produtos": validos})

    return {
        "brasil": {p: resumo(v) for p, v in brasil.items()},
        "estados": {
            uf: {p: resumo(v) for p, v in produtos.items()}
            for uf, produtos in sorted(estados.items())
        },
        "municipios": lista,
    }


def medianas_do_mes(registros):
    """{'BR' ou UF: {produto: [mediana, postos]}} de um arquivo mensal."""
    grupos = defaultdict(list)
    for uf, _, posto, produto, _, preco in mais_recente_por_posto(registros):
        grupos[("BR", produto)].append(preco)
        grupos[(uf, produto)].append(preco)
    saida = defaultdict(dict)
    for (local, produto), precos in grupos.items():
        saida[local][produto] = [round(median(precos), 3), len(precos)]
    return dict(saida)


def juntar_historico(historico, mes, medianas):
    """Grava as medianas de um mês sem apagar os produtos do outro grupo."""
    destino = historico.setdefault(mes, {})
    for local, produtos in medianas.items():
        destino.setdefault(local, {}).update(produtos)
