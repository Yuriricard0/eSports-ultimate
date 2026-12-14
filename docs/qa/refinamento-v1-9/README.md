# Ultimate eSports Manager · Refinamento V1.9

## O que mudou

| Item | Resultado |
| --- | --- |
| #1 · Avanço | A referência de evolução é consultada uma vez por atleta em cada tentativa de avanço. A reversão descarta o cache. A avaliação do vendedor é reaproveitada entre interessados na mesma rodada. A efetivação ainda verifica a disponibilidade no elenco e no caixa após cada negócio. |
| #12 · Cópias | O backup verifica a estrutura da lista de atletas antes da rotação. A gravação continua transacional. A rotação reserva a cópia mais recente de cada outra carreira e do grupo de migração. Se o limite de 96 MiB impedir a gravação, a operação falha com orientação para exportar. |
| #21 · Laboratório | Os relatórios separam as etapas do calendário por temporada e incluem a temporada, o dia e a operação em andamento no cancelamento. Validação longa parcial. |
| #40 · Balanceamento | Idade de desenvolvimento, prazo de contrato curto e multiplicadores de interesse e preço estão reunidos em `marketTuning` e registrados pelo laboratório. Os valores anteriores foram mantidos. |
| #50 · Interface | Diagnóstico e restauração compartilham o estilo das ações, com foco visível e controles que mudam de linha. Os filtros mantêm a exportação completa dentro do limite de 80 detalhes. |
| #51 · Busca | A abertura posiciona o cursor no campo. Apelidos exatos vêm antes de prefixos e trechos. O limite de 80 caracteres vale para a consulta, sem truncar o índice. Resultados assíncronos pertencem à carreira, ao dia e à consulta. |
| #61 · Dificuldade | A criação explica o efeito sobre o caixa inicial. Os quatro níveis continuam com as mesmas chaves e valores. |
| #73 · Mapas | Os marcadores das funções do MOBA ganharam tamanho e contraste. Uma seta identifica o ponto ativo do FPS, inclusive com movimento reduzido. O mapa usa os eventos registrados. |
| #89 · Regressões | Cobertura de escrita interrompida após a rotação, cópia inválida, limite compartilhado, troca de carreira, filtro, busca, leitura de evolução e compatibilidade. |
| #98 · Diagnóstico | O inventário entra na inspeção somente leitura. Estoque, unidade, categoria, modalidade e vínculo do atleta são verificados. Produto fora do catálogo gera aviso. Confronto nulo já sinalizado não interrompe a análise da edição. |
| #102 · Modalidades | O diagnóstico e o nome da unidade de série usam o catálogo central. Os identificadores persistidos permanecem iguais. |

A versão exibida é v1.9.0. O esquema SQLite continua em 11 e o marcador de criação continua em 1.7.0. A restauração cria uma nova carreira. O teste de falha de gravação usa uma transação em banco temporário.

## Medições

O [resumo do laboratório](laboratorio.json) registra os resultados com seed 20261123. A comparação usa o mesmo cenário brasileiro de Strike Division, dificuldade Fácil, do dia 1 ao 218. As métricas da temporada são idênticas. O avanço passou de 6.104 ms para 5.889 ms. Na execução final, o mercado ocupou cerca de 2.167 ms e a gravação dos atletas, 787 ms. A medição inclui apenas o avanço no laboratório SQLite, sem renderização nem armazenamento OPFS do navegador. Uma execução por versão e a concorrência com outros testes limitam a comparação.

| Cenário solicitado | Concluídas | Último dia concluído | Interrupção |
| --- | ---: | ---: | --- |
| Strike Division · 50 | 9 | 3.256 | Temporada 10, dia 3.296 |
| Legends of Eternity · 100 | 6 | 2.157 | Temporada 7, dia 2.522 |

As duas execuções longas receberam um sinal de cancelamento após seis minutos cada. Todos os campeonatos das 15 temporadas concluídas tiveram campeão e as verificações SQLite passaram sem erros de chave estrangeira. Essas execuções ocorreram durante o refinamento, antes da extração final de parâmetros, e não comprovam estabilidade em 50 ou 100 temporadas. Os horários e custos de cada etapa dependem da carga da máquina.

## Verificação visual

Edge com perfil temporário, em 1366×768 e 1920×1080. As telas de gestão foram montadas com dados de teste, incluindo inconsistências intencionais. As partidas foram geradas pelo simulador com equipes de teste. A busca aceitou digitação imediata, manteve o atleta oculto fora dos resultados e abriu o destino por teclado. A transmissão respondeu ao teclado com movimento reduzido e sem rolagem horizontal da página.

| Capturas em 1366×768 | Verificação |
| --- | --- |
| [Dificuldade](dificuldade-1366x768.png) | Caixa inicial e seleção do nível Desafiador |
| [Diagnóstico](diagnostico-1366x768.png) | Resumo de nove sistemas e filtro por gravidade |
| [Recuperação](recuperacao-1366x768.png) | Uso de espaço e confirmação na própria cópia |
| [Busca](busca-1366x768.png) | Consulta sem acento e seleção por teclado |
| [MOBA](moba-1366x768.png) e [FPS](fps-1366x768.png) | Indicadores, linha do tempo e transição para o resultado |

Em uma segunda sessão temporária, o aplicativo completo criou uma carreira com o nível Desafiador. A primeira mudança de dia levou cerca de 900 ms entre o clique e o quadro seguinte à atualização da data em 1920×1080, com Vite em desenvolvimento. O diagnóstico do dia 2 retornou zero erros e zero avisos. O ponto manual passou na verificação e foi restaurado como outra carreira. Após recarregar a página, as duas carreiras estavam no dia 2 e mantinham a chave de dificuldade `Difícil`.

As demais telas permanecem documentadas nas capturas anteriores de [competições](../competicoes-v1-6/), [finanças e loja](../gestao-v1-7/) e [notícias](../narrativa-v1-8/).

## Verificação da versão

`npm run verify:release` terminou com código 0. Os 314 testes passaram, sem falhas, cancelamentos ou testes ignorados. A suíte de seis temporadas por modalidade restaurou backups de 111,05 MiB no dia 2.148 de MOBA e de 91,52 MiB no dia 2.173 de FPS. Essas execuções são independentes dos cenários longos do laboratório. Os testes direcionados de interface e mercado foram repetidos após os ajustes correspondentes.

O build passou e a verificação offline encontrou os 579 arquivos previstos, totalizando 77,01 MiB. O Vite emitiu um aviso de tamanho acima de 500 kB para os pacotes JavaScript principal e do worker.
