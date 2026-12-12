"""Executa o pipeline:  python -m pipeline [--sem-historico]"""

import argparse
import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from . import fontes, transformar

DADOS = Path(__file__).resolve().parent.parent / "dados"
DESDE = "2024-01"
MAX_REJEITADOS = 0.05  # acima disso o arquivo provavelmente mudou de formato
MIN_LINHAS = 5000
ESTADOS = 27


def processar(conteudo):
    linhas = transformar.ler_csv(conteudo)
    registros, rejeitados = transformar.limpar(linhas)
    if not linhas or sum(rejeitados.values()) / len(linhas) > MAX_REJEITADOS:
        raise ValueError(f"qualidade insuficiente: {len(linhas)} linhas, {dict(rejeitados)}")
    return len(linhas), registros, rejeitados


def coletar_atual():
    lidas, registros, rejeitados = 0, [], Counter()
    for url in fontes.ATUAIS:
        print("baixando", url.rsplit("/", 1)[1])
        n, novos, recusados = processar(fontes.baixar(url))
        lidas += n
        registros += novos
        rejeitados += recusados

    if lidas < MIN_LINHAS:
        raise ValueError(f"poucas linhas na coleta atual: {lidas}")
    unicos = transformar.mais_recente_por_posto(registros)
    saida = transformar.agregar(unicos)
    if len(saida["estados"]) < ESTADOS:
        raise ValueError(f"faltam estados: só {len(saida['estados'])}")

    datas = [r[4] for r in registros]
    saida["gerado_em"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    saida["periodo"] = {"de": min(datas).isoformat(), "ate": max(datas).isoformat()}
    saida["qualidade"] = {
        "linhas_lidas": lidas,
        "linhas_validas": len(registros),
        "precos_por_posto": len(unicos),
        "rejeitadas": dict(rejeitados),
    }
    return saida


def atualizar_historico(anterior):
    """Baixa só os meses que faltam, além dos dois mais recentes (podem ser revisados)."""
    meses = anterior.get("meses", {})
    processados = set(anterior.get("processados", []))
    pagina = fontes.baixar(fontes.PAGINA).decode("utf-8", "replace")
    arquivos = fontes.arquivos_mensais(pagina, DESDE)
    if not arquivos:
        raise ValueError("nenhum arquivo mensal encontrado na página da ANP")
    recentes = sorted({mes for mes, _ in arquivos})[-2:]

    falhas = []
    for (mes, grupo), url in sorted(arquivos.items()):
        if f"{mes}/{grupo}" in processados and mes not in recentes:
            continue
        print("histórico", mes, grupo)
        try:
            _, registros, _ = processar(fontes.baixar(url))
        except (OSError, ValueError) as erro:
            print(f"  ignorado: {erro}", file=sys.stderr)
            falhas.append(f"{mes}/{grupo}")
            continue
        transformar.juntar_historico(meses, mes, transformar.medianas_do_mes(registros))
        processados.add(f"{mes}/{grupo}")

    return {
        "meses": dict(sorted(meses.items())),
        "processados": sorted(processados),
        "falhas": falhas,
    }


def ler_json(caminho):
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {}


def gravar_json(caminho, dados):
    """Grava em arquivo temporário e só então substitui, para não publicar pela metade."""
    temporario = caminho.with_suffix(".tmp")
    texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    temporario.write_text(texto, encoding="utf-8")
    temporario.replace(caminho)


def main():
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument("--sem-historico", action="store_true",
                            help="coleta só as últimas quatro semanas")
    opcoes = argumentos.parse_args()

    DADOS.mkdir(exist_ok=True)
    gravar_json(DADOS / "atual.json", coletar_atual())
    if not opcoes.sem_historico:
        caminho = DADOS / "historico.json"
        gravar_json(caminho, atualizar_historico(ler_json(caminho)))
    print("pronto")


if __name__ == "__main__":
    main()
