"""Onde estão os arquivos da ANP e como baixá-los."""

import re
import time
import urllib.request

BASE = "https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos"
PAGINA = BASE + "/serie-historica-de-precos-de-combustiveis"
ATUAIS = [
    BASE + "/arquivos/shpc/qus/ultimas-4-semanas-gasolina-etanol.csv",
    BASE + "/arquivos/shpc/qus/ultimas-4-semanas-diesel-gnv.csv",
]
AGENTE = "painel-combustiveis/1.0"

# Os nomes dos arquivos mensais não seguem um padrão único. Exemplos reais:
#   2025/precos-gasolina-etanol-12.csv
#   2026/11-gasolina-etanol.csv
#   2026/04-dados-abertos-precos-gasolina-etanol      (sem .csv)
#   2026/02-cados-abertos-preco-gasolina-etanol.csv   (erro de digitação)
MENSAL = re.compile(r"/shpc/dsan/(\d{4})/([^/\"'?#]+)$")
GRUPOS = ("gasolina-etanol", "diesel-gnv")


def baixar(url, tentativas=3):
    """Baixa uma URL e devolve os bytes, tentando de novo se falhar."""
    pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE})
    for tentativa in range(1, tentativas + 1):
        try:
            with urllib.request.urlopen(pedido, timeout=180) as resposta:
                return resposta.read()
        except OSError:
            if tentativa == tentativas:
                raise
            time.sleep(5 * tentativa)


def identificar(url):
    """Devolve (mês 'AAAA-MM', grupo) de um arquivo mensal, ou None."""
    achado = MENSAL.search(url)
    if not achado:
        return None
    ano, nome = achado.groups()
    grupo = next((g for g in GRUPOS if g in nome), None)
    if not grupo:
        return None
    nome = nome.removesuffix(".csv")
    mes = re.match(r"(\d{2})-", nome) or re.search(r"-(\d{2})$", nome)
    if not mes or not 1 <= int(mes.group(1)) <= 12:
        return None
    return f"{ano}-{mes.group(1)}", grupo


def arquivos_mensais(html, desde):
    """Lista {(mês, grupo): url} a partir do HTML da página da ANP."""
    achados = {}
    for url in re.findall(r'href="([^"]+)"', html):
        chave = identificar(url)
        if chave and chave[0] >= desde:
            achados[chave] = url
    return achados
