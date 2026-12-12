import unittest
from datetime import date

from pipeline import fontes, transformar

CABECALHO = ("Estado - Sigla;Municipio;CNPJ da Revenda;Produto;"
             "Data da Coleta;Valor de Venda")


def arquivo(*linhas):
    return ("﻿" + "\n".join((CABECALHO, *linhas))).encode("utf-8")


def registro(posto="1", preco=6.0, dia=1, uf="PB", municipio="PATOS", produto="gasolina"):
    return (uf, municipio, posto, produto, date(2026, 12, dia), preco)


class Fontes(unittest.TestCase):
    def test_reconhece_os_nomes_irregulares_da_anp(self):
        base = "https://www.gov.br/x/arquivos/shpc/dsan/"
        casos = {
            "2025/precos-gasolina-etanol-12.csv": ("2025-12", "gasolina-etanol"),
            "2026/11-diesel-gnv.csv": ("2026-11", "diesel-gnv"),
            "2026/04-dados-abertos-precos-gasolina-etanol": ("2026-04", "gasolina-etanol"),
            "2026/02-cados-abertos-preco-gasolina-etanol.csv": ("2026-02", "gasolina-etanol"),
            "2026/09-dados-abertos-precos-2026-09-diesel-gnv.csv": ("2026-09", "diesel-gnv"),
            "2026/11-glp.csv": None,
        }
        for nome, esperado in casos.items():
            with self.subTest(nome=nome):
                self.assertEqual(fontes.identificar(base + nome), esperado)

    def test_lista_apenas_a_partir_do_mes_pedido(self):
        html = ('<a href="https://a/shpc/dsan/2023/precos-diesel-gnv-12.csv">x</a>'
                '<a href="https://a/shpc/dsan/2024/precos-diesel-gnv-01.csv">y</a>')
        self.assertEqual(list(fontes.arquivos_mensais(html, "2024-01")),
                         [("2024-01", "diesel-gnv")])


class Limpeza(unittest.TestCase):
    def test_converte_virgula_decimal_data_e_cnpj(self):
        linhas = transformar.ler_csv(
            arquivo("pb;Patos; 08.220.930/0001-62;GASOLINA;17/11/2026;5,89"))
        registros, rejeitados = transformar.limpar(linhas)
        self.assertEqual(
            registros,
            [("PB", "PATOS", "08220930000162", "gasolina", date(2026, 11, 17), 5.89)])
        self.assertFalse(rejeitados)

    def test_separa_linhas_ruins_por_motivo(self):
        linhas = transformar.ler_csv(arquivo(
            "PB;PATOS;1;QUEROSENE;17/11/2026;5,89",
            "PB;;1;ETANOL;17/11/2026;4,00",
            "PB;PATOS;1;ETANOL;ontem;4,00",
            "PB;PATOS;1;ETANOL;17/11/2026;0,01",
        ))
        registros, rejeitados = transformar.limpar(linhas)
        self.assertEqual(registros, [])
        self.assertEqual(sorted(rejeitados.values()), [1, 1, 1, 1])

    def test_recusa_arquivo_com_formato_diferente(self):
        with self.assertRaises(ValueError):
            transformar.ler_csv(b"a;b\n1;2")


class Agregacao(unittest.TestCase):
    def test_fica_com_o_preco_mais_recente_de_cada_posto(self):
        unicos = transformar.mais_recente_por_posto(
            [registro(preco=6.5, dia=1), registro(preco=6.0, dia=8)])
        self.assertEqual([r[5] for r in unicos], [6.0])

    def test_cidade_com_poucos_postos_fica_de_fora(self):
        saida = transformar.agregar([registro("1"), registro("2")])
        self.assertEqual(saida["municipios"], [])
        self.assertEqual(saida["estados"]["PB"]["gasolina"]["postos"], 2)

    def test_mediana_por_estado_e_pais(self):
        saida = transformar.agregar(
            [registro("1", 5.0), registro("2", 6.0), registro("3", 9.0)])
        self.assertEqual(saida["brasil"]["gasolina"]["mediana"], 6.0)
        self.assertEqual(saida["municipios"][0]["produtos"]["gasolina"]["min"], 5.0)

    def test_historico_junta_os_dois_grupos_do_mesmo_mes(self):
        historico = {}
        transformar.juntar_historico(historico, "2026-11", {"BR": {"gasolina": [6.0, 10]}})
        transformar.juntar_historico(historico, "2026-11", {"BR": {"diesel": [5.8, 7]}})
        self.assertEqual(set(historico["2026-11"]["BR"]), {"gasolina", "diesel"})


if __name__ == "__main__":
    unittest.main()
