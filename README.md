# ⛽ Preço dos combustíveis no Brasil

[![pipeline](https://github.com/brunosuassuna/combustiveis-dashboard/actions/workflows/pipeline.yml/badge.svg)](https://github.com/brunosuassuna/combustiveis-dashboard/actions/workflows/pipeline.yml)
![Python](https://img.shields.io/badge/Python-só_biblioteca_padrão-3776ab)
![Dados](https://img.shields.io/badge/dados-ANP-1d5c41)

**Etanol ou gasolina? Quanto custa abastecer na sua cidade?**

Um pipeline que coleta os preços pesquisados pela ANP, trata, confere a qualidade e publica um dashboard, sozinho, toda semana.

### 👉 [Ver o dashboard no ar](https://brunosuassuna.github.io/combustiveis-dashboard/)

[![Panorama com preços medianos e ranking por estado](docs/preview.jpg)](https://brunosuassuna.github.io/combustiveis-dashboard/)

## 📋 Cinco abas

| Aba | Pergunta |
|---|---|
| **Panorama** | Onde o combustível é mais caro? |
| **Etanol ou gasolina** | O que compensa no seu estado e no seu posto? |
| **Minha cidade** | Quanto custa aqui, comparado com o estado? |
| **Evolução** | Como o preço mudou mês a mês desde 2024? |
| **Sobre os dados** | Quantas linhas entraram e quantas foram recusadas? (com download em CSV) |

## 🏗️ Arquitetura

```mermaid
flowchart LR
    A[ANP<br>dados abertos] -->|CSV| B[Coleta]
    B --> C[Limpeza]
    C --> D{Qualidade}
    D -->|reprovado| E[Execução falha<br>e os dados antigos ficam]
    D -->|aprovado| F[Agregação]
    F --> G[(dados/*.json)]
    G --> H[GitHub Pages]
    I((GitHub Actions<br>toda segunda)) -.-> B
```

```
pipeline/     fontes.py (coleta) · transformar.py (regras) · __main__.py (orquestração)
tests/        testes das regras, sem acesso à rede
dados/        JSON publicado, versionado a cada execução
js/ css/      dashboard, sem bibliotecas e sem build
```

## 🧠 Decisões de projeto

- **Mediana, não média:** um preço digitado errado não distorce o resultado.
- **Um preço por posto:** nas quatro semanas, vale a coleta mais recente, para um posto visitado duas vezes não pesar o dobro.
- **Mínimo de 3 postos por cidade:** abaixo disso o número não representa a cidade.
- **Falhar é melhor que publicar errado:** coluna ausente, mais de 5% de linhas ruins ou estado faltando interrompem a coleta.
- **Carga incremental:** só os meses que faltam são baixados, além dos dois mais recentes, que podem ser revisados.
- **Nomes de arquivo irregulares:** a ANP publica os meses com padrões diferentes (um sem `.csv`, outro com erro de digitação). O leitor trata todos, e há teste para isso.
- **Só biblioteca padrão:** nada para instalar, nem no computador nem no servidor.

## ▶️ Rodar no seu computador

```bash
python -m unittest discover -s tests -t .
python -m pipeline                  # coleta e gera dados/*.json
python -m pipeline --sem-historico  # só as últimas quatro semanas
python -m http.server 8000          # abra http://localhost:8000
```

## 📐 Cálculos

- **Etanol compensa** quando custa até 70% do preço da gasolina, porque rende menos por litro. A proporção exata varia de carro para carro.
- **Tanque de 50 litros:** diferença entre as medianas do estado mais caro e do mais barato, vezes 50.

## Fonte

[ANP — Série histórica de preços de combustíveis](https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/serie-historica-de-precos-de-combustiveis). Os valores são medianas dos postos pesquisados, não de todos os postos do país. Projeto pessoal, sem vínculo com a ANP.
