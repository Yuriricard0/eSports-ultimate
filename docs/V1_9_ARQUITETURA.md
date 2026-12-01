# V1.9 · Bloco 8

## Limites entre os módulos

| Responsabilidade | Código e invariantes |
| --- | --- |
| Catálogo de modalidades | `src/game-core/modalities.ts` mantém ID persistido, nome, atributos, funções, tipo de entrada e unidade da série. `attributes.ts` mantém pesos por função e expõe os contratos usados pelo jogo. `MOBA`, `FPS`, `moba_*` e `fps_*` continuam sendo identificadores do save. |
| Carreira, calendário e persistência | `career.ts`, `calendar.ts` e `src/persistence/worker.ts`. O worker processa solicitações em série e mantém o avanço e o corte da agenda numa transação. Um confronto criado durante o avanço pode exigir reversão e repetição até a data correta. |
| Organizações, finanças, contratos, mercado e notícias | `dynamic-world.ts`, `finance.ts`, `ai-finance.ts`, `recruitment.ts`, `market.ts` e `news.ts`. Esses módulos usam a modalidade para filtrar e aplicar elegibilidade, reaproveitando os mesmos registros de carreira. `backup.ts` restaura cópias em novos IDs e valida o esquema existente. |
| Motor e tática | `matches.ts` calcula forças, simula e registra resultados por modalidade. `match-tactics.ts` contém fases e objetivos de MOBA, mapas e decisões de rodada de CS2. O replay consome marcos registrados e aceita partidas antigas sem marcos. |
| Formatos e progressão | `entry.ts`, `competitions.ts`, `competition-formats.ts`, `competition-pyramid.ts`, `competition-registration.ts` e `competition-rankings.ts`. MOBA tem divisão regional e regras de importação. CS2 tem circuito e acesso pelo ranking de `competitiveFpsRanking`. Classificações e resultados históricos seguem a edição persistida. |

Ao ampliar as modalidades, mantenha os IDs gravados estáveis. Comece pelos atributos, papéis e elegibilidade, depois adicione as regras de partida, entrada, classificação, mapa e interface. Valide a criação, a primeira temporada, séries oficiais, restauração e casos administrativos em conjunto. O catálogo tipado concentra os contratos comuns. Cada modalidade ainda precisa de regras e testes próprios.

## Testes e balanceamento

- [Referência de desempenho e parâmetros](V1_9_BASELINE.md), [comparação de calendário](V1_9_DESEMPENHO.md) e [recuperação de saves](V1_9_RECUPERACAO.md).
- [Laboratório isolado](V1_9_LABORATORIO.md) e [diagnóstico e verificação pré-publicação](V1_9_DIAGNOSTICO.md). A validação do Bloco 8 acrescenta duração de cada temporada, tempo de calendário, dias realmente avançados e resumo dos rankings. Os tempos ficam fora da comparação determinística entre seeds.
- A validação revelou dois bloqueios ligados à disponibilidade de titulares. A abertura da primeira temporada mantém a escalação completa como requisito. A partir da segunda, uma organização em reconstrução pode manter as vagas conquistadas enquanto recompõe o elenco. A força de abertura fica em zero quando faltam titulares, e a escalação continua sendo validada na partida. A resolução administrativa já aplicada ao MOBA regional agora cobre rivais incompletos em ambas as modalidades. Ela registra o resultado sem mapas simulados e preserva a confirmação exigida para a derrota administrativa da organização do jogador.

## Pendência de balanceamento encontrada

Ao fechar a quinta temporada de CS2 com as seeds `20261121` e `20261122`, os 557 clubes com contas de IA tinham folha em atraso, o saldo mediano era zero e o relatório não registrou transferências pagas entre clubes naquele ano. A leitura de `ai-finance.ts` mostra saldo inicial, prêmios e receitas de vendas, mas não um fluxo recorrente de receitas comparável ao pagamento mensal da folha. A investigação da sustentabilidade econômica permanece aberta. A correção de calendário mantém o comportamento financeiro observado para que ele possa ser reproduzido e calibrado separadamente.

## Simulações de longa duração

O laboratório usou os comandos do worker, o catálogo distribuído, Brasil, dificuldade Fácil e SQLite em memória. A política de contratação do laboratório conta titulares importados antes de oferecer o próximo contrato em MOBA. Essa política aplica a regra regional existente e tem revisão registrada no relatório.

| Modalidade e seed | Temporadas | Último dia | SQLite e notícias no fechamento | Universo na última temporada |
| --- | ---: | ---: | --- | --- |
| MOBA `20261120` | 10 | 3618 | 61,77 MiB, 1.771 notícias e zero erros de referência | 558 organizações, 3.998 atletas ativos, 186 novos e 22 aposentadorias na modalidade |
| CS2 `20261121` | 25 | 9089 | 143,62 MiB, 6.745 notícias e zero erros de referência | 558 organizações, 5.262 atletas ativos, 168 novos e 144 aposentadorias na modalidade |
| CS2 `20261123` | 50 | 18236 | 277,66 MiB, 17.449 notícias e zero erros de referência | 558 organizações, 5.226 atletas ativos, 179 novos e 182 aposentadorias na modalidade |

O MOBA fechou dez campeonatos na última temporada, com 57 organizações no ranking mundial. A coorte gerou alerta estatístico por atletas ativos com 40 anos ou mais. Na décima temporada, 366 dias avançaram em 16,54 s de tempo acumulado no worker sob carga concorrente.

O CS2 fechou seis campeonatos na 25ª temporada, com 25 organizações no ranking mundial. A temporada processou 365 dias em 34,83 s de tempo acumulado de avanço. Entre as temporadas 10 e 25, o SQLite passou de 66,65 para 143,62 MiB e o histórico editorial passou de 1.375 para 6.745 entradas. Já na 20ª temporada, 117,33 MiB ultrapassavam o orçamento de 96 MiB das cópias rotativas. Na 25ª, o tamanho superou também os 128 MiB aceitos pelo importador. São medidas do SQLite do laboratório. As cotas do navegador ainda exigem validação própria, e restauração de carreiras desse tamanho permanece um risco de publicação.

Na segunda seed de CS2, as 50 temporadas terminaram com SQLite íntegro e sem falhas de execução. A 50ª fechou seis campeonatos, 26 organizações no ranking mundial e 366 dias em 27,89 s acumulados de avanço. A comparação das seeds na temporada 25 mostrou 143,62 e 143,82 MiB, com 6.745 e 6.718 notícias, respectivamente. O cenário de 100 temporadas ficou pendente diante do tempo de execução e do limite de restauração já superado. `npm run verify:release` passou com 232 testes. Após os ajustes finais de abertura, 39 testes focados passaram e o build verificou os 308 recursos offline.
