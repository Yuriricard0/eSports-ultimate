# Patch 5 · Economia das organizações rivais

O fluxo anterior pagava a folha a cada 30 dias. As entradas vinham do aporte inicial, de premiações e de vendas eventuais. Depois que a reserva e essas entradas acabavam, o saldo era consumido pela folha e o atraso barrava novas contratações. A revisão também encontrou uma divergência temporária na reposição anual, quando a folha incorporava o substituto antes de retirar o salário do veterano.

O novo fechamento usa reputação, equipes cadastradas, divisão, estrutura de Academy e títulos recentes para estimar as receitas de patrocínio e operação. A referência comercial limita o impacto da folha sobre a receita. O caixa paga a folha e os atrasos antes dos custos operacionais. Reservas e folga para contratações variam conforme o perfil financeiro. O fechamento usa o controle de datas existente e mantém os lançamentos gravados.

## Como foi medido

- **CS2** executa carreiras completas pelo laboratório, com partidas, premiações, desenvolvimento, contratações e uma organização do usuário gerida pelo roteiro existente. Foram usadas as seeds `20261119` e `20261121`. A comparação anterior executa a lógica financeira da revisão `100c75a` no mesmo roteiro.
- **Ciclos** isolam a economia no catálogo de 556 clubes. Cada ciclo dura 360 dias, com desenvolvimento mensal, renovação anual e reposição de elenco. O cenário exclui partidas, prêmios e interferência do clube do usuário. O comando `npm run lab -- --economy 20261119 20261121` reproduz esse teste de estresse com o código atual.
- Atraso é o saldo de folha em aberto no fechamento. Recuperação significa que um clube estava com atraso na medição anterior e chegou à medição atual sem atraso. A reserva alta é um indicador de caixa acima de 24 folhas mensais para clubes com folha positiva.
- Em CS2, contratações e lançamentos correspondem ao intervalo desde a temporada anterior. No teste de estresse, correspondem ao intervalo desde o ponto anterior da tabela. Os valores financeiros estão em milhões de reais.

## Saldos, atrasos e contratações

| Cenário | Seed | Horizonte | Clubes | Saldo mediano antes → depois | P10 a P90 depois | Clubes em atraso antes → depois | Contratações antes → depois | Recuperações antes → depois | Reservas altas antes → depois |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ciclos | 20261119 | 1 | 556 → 556 | 0,00 → 0,31 | 0,20 a 0,81 | 556 (100%) → 6 (1,1%) | 0 → 0 | 0 → 0 | 0 → 5 |
| Ciclos | 20261119 | 5 | 556 → 556 | 0,00 → 0,42 | 0,25 a 0,95 | 556 (100%) → 19 (3,4%) | 0 → 267 | 0 → 0 | 0 → 7 |
| Ciclos | 20261119 | 10 | 556 → 556 | 0,00 → 0,45 | 0,25 a 0,95 | 556 (100%) → 19 (3,4%) | 0 → 1164 | 0 → 3 | 0 → 1 |
| Ciclos | 20261119 | 25 | 556 → 556 | 0,00 → 0,46 | 0,13 a 0,92 | 556 (100%) → 20 (3,6%) | 0 → 3346 | 0 → 11 | 0 → 2 |
| Ciclos | 20261121 | 1 | 556 → 556 | 0,00 → 0,31 | 0,20 a 0,81 | 556 (100%) → 4 (0,7%) | 0 → 0 | 0 → 0 | 0 → 4 |
| Ciclos | 20261121 | 5 | 556 → 556 | 0,00 → 0,42 | 0,25 a 0,98 | 556 (100%) → 18 (3,2%) | 0 → 267 | 0 → 0 | 0 → 5 |
| Ciclos | 20261121 | 10 | 556 → 556 | 0,00 → 0,45 | 0,26 a 0,96 | 556 (100%) → 15 (2,7%) | 0 → 1166 | 0 → 4 | 0 → 0 |
| Ciclos | 20261121 | 25 | 556 → 556 | 0,00 → 0,46 | 0,11 a 0,91 | 556 (100%) → 25 (4,5%) | 0 → 3318 | 0 → 9 | 0 → 1 |
| CS2 | 20261119 | 1 | 556 → 556 | 0,00 → 0,31 | 0,19 a 0,77 | 553 (99,5%) → 0 (0%) | 0 → 0 | 0 → 0 | 0 → 3 |
| CS2 | 20261119 | 5 | 557 → 557 | 0,00 → 0,42 | 0,25 a 0,97 | 557 (100%) → 19 (3,4%) | 0 → 268 | 0 → 1 | 0 → 9 |
| CS2 | 20261119 | 10 | 558 → 558 | 0,00 → 0,45 | 0,25 a 0,96 | 558 (100%) → 16 (2,9%) | 0 → 232 | 0 → 1 | 0 → 3 |
| CS2 | 20261121 | 1 | 556 → 556 | 0,00 → 0,30 | 0,18 a 0,75 | 554 (99,6%) → 0 (0%) | 0 → 0 | 0 → 0 | 0 → 1 |
| CS2 | 20261121 | 5 | 557 → 557 | 0,00 → 0,42 | 0,25 a 0,99 | 557 (100%) → 18 (3,2%) | 0 → 268 | 0 → 1 | 0 → 6 |
| CS2 | 20261121 | 10 | 558 → 558 | 0,00 → 0,45 | 0,26 a 0,96 | 558 (100%) → 13 (2,3%) | 0 → 233 | 0 → 1 | 0 → 0 |

## Movimentações registradas por categoria

Entradas têm sinal positivo e despesas têm sinal negativo. Categorias ausentes tiveram valor zero. O aporte inicial é saldo de abertura e fica fora dos lançamentos.

| Cenário | Seed | Horizonte | Revisão | Receitas e despesas em R$ milhões |
| --- | ---: | ---: | --- | --- |
| Ciclos | 20261119 | 1 | Antes | folha -217,86 |
| Ciclos | 20261119 | 1 | Depois | receita operacional 130,00, custos operacionais -43,43, folha -452,93, patrocínio 395,03 |
| Ciclos | 20261119 | 5 | Antes | Sem lançamentos |
| Ciclos | 20261119 | 5 | Depois | luvas -17,51, receita operacional 567,98, custos operacionais -242,44, folha -1.984,99, patrocínio 1.730,53 |
| Ciclos | 20261119 | 10 | Antes | Sem lançamentos |
| Ciclos | 20261119 | 10 | Depois | luvas -75,04, receita operacional 792,73, custos operacionais -325,28, folha -2.805,55, patrocínio 2.414,44 |
| Ciclos | 20261119 | 25 | Antes | Sem lançamentos |
| Ciclos | 20261119 | 25 | Depois | luvas -227,07, receita operacional 2.489,23, custos operacionais -996,46, folha -8.851,04, patrocínio 7.568,93 |
| Ciclos | 20261121 | 1 | Antes | folha -217,00 |
| Ciclos | 20261121 | 1 | Depois | receita operacional 129,71, custos operacionais -43,65, folha -451,16, patrocínio 394,12 |
| Ciclos | 20261121 | 5 | Antes | Sem lançamentos |
| Ciclos | 20261121 | 5 | Depois | luvas -16,49, receita operacional 567,02, custos operacionais -245,08, folha -1.977,35, patrocínio 1.726,88 |
| Ciclos | 20261121 | 10 | Antes | Sem lançamentos |
| Ciclos | 20261121 | 10 | Depois | luvas -73,89, receita operacional 789,82, custos operacionais -330,27, folha -2.784,58, patrocínio 2.404,53 |
| Ciclos | 20261121 | 25 | Antes | Sem lançamentos |
| Ciclos | 20261121 | 25 | Depois | luvas -217,85, receita operacional 2.439,07, custos operacionais -964,14, folha -8.704,72, patrocínio 7.416,78 |
| CS2 | 20261119 | 1 | Antes | prêmio 1,87, folha -218,81 |
| CS2 | 20261119 | 1 | Depois | prêmio 1,87, receita operacional 85,56, custos operacionais -29,49, folha -297,00, patrocínio 259,50 |
| CS2 | 20261119 | 5 | Antes | prêmio 2,42, folha -1,87 |
| CS2 | 20261119 | 5 | Depois | prêmio 2,42, luvas -17,69, receita operacional 135,69, custos operacionais -59,56, folha -475,11, patrocínio 412,39 |
| CS2 | 20261119 | 10 | Antes | prêmio 2,42, folha -2,42 |
| CS2 | 20261119 | 10 | Depois | prêmio 2,42, luvas -13,09, receita operacional 163,65, custos operacionais -71,02, folha -577,52, patrocínio 496,93 |
| CS2 | 20261121 | 1 | Antes | prêmio 1,87, folha -217,56 |
| CS2 | 20261121 | 1 | Depois | prêmio 1,87, receita operacional 74,47, custos operacionais -25,98, folha -258,09, patrocínio 225,89 |
| CS2 | 20261121 | 5 | Antes | prêmio 2,42, folha -2,42 |
| CS2 | 20261121 | 5 | Depois | prêmio 2,42, luvas -16,50, receita operacional 147,03, custos operacionais -67,11, folha -513,66, patrocínio 447,00 |
| CS2 | 20261121 | 10 | Antes | prêmio 2,42, folha -1,87 |
| CS2 | 20261121 | 10 | Depois | prêmio 2,42, luvas -14,00, receita operacional 163,47, custos operacionais -70,22, folha -576,51, patrocínio 495,87 |

## Limitações observadas

Na décima temporada completa, o SQLite passou de 66,7–66,9 MiB para 121,3–121,6 MiB nas duas seeds. O tamanho é do banco inteiro. A medição não separa o peso dos novos lançamentos financeiros do crescimento de outros históricos. A integridade do SQLite passou nas duas execuções.

As contratações medidas foram principalmente reposições de elenco. O laboratório não registrou transferências pagas entre clubes na décima temporada em nenhuma das versões. A validação de 25 ciclos isola a economia, com campeonatos completos testados até a décima temporada.
