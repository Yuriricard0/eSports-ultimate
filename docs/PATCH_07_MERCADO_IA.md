# Patch 7 · Mercado entre organizações

A reposição gratuita e a compra paga já usavam o caixa dos rivais. A rodada paga selecionava um candidato entre 24 nomes por função, exigia ganho imediato sobre um titular e oferecia um percentual fixo do valor de referência. A exigência de reposição do vendedor só entrava depois da escolha. Isso combinava busca estreita, preço pouco sensível ao contexto e descarte tardio de propostas.

O comprador agora prioriza posições vazias e considera profundidade, idade, desempenho público, fragilidades registradas no plano da temporada e contratos próximos do fim. O vendedor verifica a reposição e precifica conforme importância, prazo e situação financeira. Clubes que buscam títulos podem preservar o titular quando a reposição é inferior. A compra segue as travas de caixa e de folha e os intervalos por atleta. Vendas aceitas registram o mesmo valor nos dois clubes, atualizam o vínculo e guardam o histórico do atleta.

O calendário existente aplica rodadas semanais. As restrições de empréstimo, escalação regional e inscrições das competições continuam aplicáveis. O jogo ainda não possui uma janela global de transferências entre rivais. Vínculos de rivais anteriores ao patch sem prazo registrado continuam sem data inventada. Os novos vínculos pagos registram salário e término.

O UEM News usa vendas concluídas e seus registros públicos, com os limites editoriais já existentes. Propostas e recusas entre clubes ficam nos dados do mercado.

Clubes com plano de temporada usam sua memória persistida. Para os clubes fora das competições acompanhadas pela carreira, o mercado aplica o mesmo cálculo de perfil com divisão, reputação, Academy, elenco e contas atuais. Esse cálculo fica restrito à rodada e dispensa inventar temporadas anteriores.

## Validação

O cenário controlado registrou a venda de um reserva, manteve o titular no vendedor e recusou uma segunda proposta que tiraria a cobertura na mesma função. Os lançamentos nos dois clubes fecharam pelo mesmo valor, o atleta ficou em apenas um elenco e reabrir o save preservou uma única transação e uma única manchete. O teste também verificou a conclusão do vínculo na data prevista. Em outro cenário, um clube formador e um competitivo escolheram atletas diferentes diante da mesma necessidade.

As simulações completas usaram CS2 e as seeds `20261119` e `20261121`. Os números por temporada correspondem aos negócios desde o fechamento anterior. A referência anterior é a rodada do Patch 5 com as mesmas seeds, que registrou zero transferências pagas nas temporadas apresentadas.

## Resultados por temporada

| Seed | Temporada | Livres antes → depois | Pagas antes → depois | Valor movimentado | Compradores / vendedores | Clubes com vagas | Clubes em atraso antes → depois | Preço mediano |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 20261119 | 5 | 268 → 258 | 0 → 279 | R$ 15.594.458 | 215 / 217 | 0 | 19 → 14 | R$ 38.389 |
| 20261119 | 10 | 232 → 233 | 0 → 315 | R$ 13.613.367 | 230 / 250 | 0 | 16 → 10 | R$ 32.592 |
| 20261121 | 5 | 268 → 255 | 0 → 297 | R$ 15.363.222 | 228 / 243 | 0 | 18 → 13 | R$ 37.632 |
| 20261121 | 10 | 233 → 221 | 0 → 322 | R$ 17.142.405 | 240 / 249 | 0 | 13 → 9 | R$ 34.272 |

## Negociações por perfil

Cada célula mostra vendas concluídas sobre propostas registradas. A triagem anterior ao envio e os recusados nessa triagem ficam fora dessa contagem.

| Seed | Temporada | Formadora | Competitiva | Equilibrada | Investidora | Reconstrução | Sem perfil |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 20261119 | 5 | 35/35 | 12/12 | 167/167 | 63/63 | 2/2 | 0/0 |
| 20261119 | 10 | 38/38 | 8/8 | 183/183 | 85/85 | 1/1 | 0/0 |
| 20261121 | 5 | 46/46 | 15/15 | 157/157 | 79/79 | 0/0 | 0/0 |
| 20261121 | 10 | 38/40 | 13/13 | 183/183 | 88/88 | 0/0 | 0/0 |
