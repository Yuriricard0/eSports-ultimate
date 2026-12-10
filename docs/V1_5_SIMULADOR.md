# V1.5 — Calibração e leitura tática

## Amostra histórica

A linha de base usou 11.000 partidas. A rodada final usou 13.000 partidas, com 500 seeds por cenário e modalidade. Os elencos sintéticos têm cinco atletas, um por função. A comparação de estratégias usa o mesmo elenco nas duas condições. As porcentagens descrevem esta amostra.

A bateria original precede os pares com ordem invertida. A seção de refinamento abaixo documenta os comandos e a amostra atuais.

## Taxa de vitória da equipe mais forte

| Diferença de Overall | MOBA antes | MOBA depois | CS2 antes | CS2 depois |
| --- | ---: | ---: | ---: | ---: |
| 5 | 63,0% | 60,2% | 67,4% | 59,6% |
| 15 | 87,6% | 82,8% | 91,6% | 79,8% |
| 30 | 93,8% | 93,8% | 98,4% | 88,4% |

No MOBA, o peso final dos abates e dos objetivos foi reduzido para moderar a vantagem que já aparece nos confrontos anteriores. No CS2, o peso da força pré-jogo por round foi reduzido porque o efeito acumulava ao longo do mapa.

## Cenários equilibrados

| Medida | MOBA | CS2 |
| --- | ---: | ---: |
| Vitórias da equipe da casa | 49,8% | 48,4% |
| Ganho com moral de 85 contra 35 | 4,4 p.p. | 2,4 p.p. |
| Ganho com 149 contra 0 dias de entrosamento | 5,4 p.p. | 4,6 p.p. |
| Ganho com Sangue Frio | 1,0 p.p. | 1,0 p.p. |
| Ganho do plano compatível sobre o mesmo elenco especializado | 4,8 p.p. | 3,2 p.p. |
| Viradas a partir do primeiro confronto ou round | 43,0% | 40,8% |
| Domínio completo | 8,0% | 5,8% |
| Duração mediana | 34 min | 37,4 min |

Domínio completo significa pelo menos três vezes os abates do perdedor no MOBA ou vitória com o adversário marcando no máximo quatro rounds no CS2. Os valores de visão, experiência e pressão das fases do MOBA representam indicadores agregados dos eventos simulados.

## Compatibilidade

O simulador grava fases, acontecimentos táticos e notas no JSON que já armazena o resultado. Partidas antigas continuam com seu placar e sua linha do tempo original. A visão 2D usa marcos das partidas novas e traça posições esquemáticas a partir deles. Os mapas de CS2 são diagramas próprios, com afinidade calculada pelos atributos atuais da equipe e rotação sem repetição na série.

## Refinamento V1.5

O laboratório usa o motor de partidas e o de séries em memória. No dia 150, cada elenco sintético tem cinco atletas nas funções titulares. Salvo indicação do cenário, ambos iniciam com Overall e atributos 60, moral 55, forma 50, fadiga zero e nenhum dia de entrosamento. Perfis especializados somam 12 aos atributos indicados no harness. A estratégia solicitada acompanha a equipe A nas duas posições.

| Execução | Comando | Mapas executados |
| --- | --- | ---: |
| Verificação inicial | `node tools/calibrate-matches.mjs 2 1` | 270 |
| Bateria principal | `node tools/calibrate-matches.mjs 256 1` | 34.834 |
| Verificação independente de ordem entre iguais | `node tools/calibrate-matches.mjs 4096 257 equivalent` | 16.384 |

A bateria principal usa as seeds 1–256 nas duas ordens. São 24 cenários avulsos no MOBA e 29 no FPS. Em cada modalidade, 12 cenários variam Overall, condição, entrosamento e perk, e outros 12 comparam os seis planos em dois perfis de elenco. No FPS há também cinco mapas com o mesmo especialista em Mirage. Os 27.136 mapas avulsos são complementados por 7.698 mapas em 3.072 séries MD1/MD3/MD5, 512 séries por formato e modalidade. Cada série aplica o desgaste entre mapas. A comparação antes/depois repetiu os mesmos 34.834 mapas com o motor de `b6621e6` em uma cópia isolada.

### Resultado da bateria principal

Vitórias da equipe A, com os dois mandos combinados. A referência entre iguais é 50% por construção quando inverter equipes idênticas apenas troca suas identidades. A medida de ordem aparece separadamente abaixo.

| Condição de A | MOBA | FPS |
| --- | ---: | ---: |
| Overall +5 / +15 / +30 | 61,91 / 83,79 / 94,73% | 61,91 / 78,91 / 88,48% |
| Moral 85 contra 35 | 54,88% | 52,73% |
| Forma 80 contra 30 | 55,47% | 53,71% |
| Entrosamento 149 dias contra 0 | 56,05% | 54,30% |
| Descansado contra fadiga 60 | 60,55% | 59,18% |
| Sangue Frio | 50,59% | 51,95% |

Em equipes equivalentes, a primeira posição venceu 49,22% no MOBA e 45,31% no FPS. A nova amostra de 4.096 seeds distintas (257–4.352, duas ordens) registrou 49,98% e 50,68%, respectivamente. No FPS dessa segunda amostra, quem atacava venceu 51.178 de 101.674 rounds na primeira posição e 42.058 de 83.890 na segunda. Uma seed e seu par invertido compartilham sorteios e não contam como duas observações independentes.

O perfil de pressão inicial venceu 55,66% com Early e 50,20% com Equilibrada. O perfil de luta coletiva venceu 56,05% com Teamfight e 50,98% com Equilibrada. No FPS, o elenco de reação/espaço obteve 53,71% com Rush contra 51,37% com Equilibrada. O elenco de coordenação/execução obteve 56,45% com Execução contra 51,95% com Equilibrada. O especialista em Mirage venceu 54,10% nesse mapa e 50,59% nos outros quatro. A vantagem observada dependeu do perfil e do mapa. Frente ao motor anterior, a maior diferença de vitória de A nos cenários avulsos foi 0,20 ponto percentual, no plano Teamfight do perfil coordenado. Nenhum coeficiente foi ajustado pelo laboratório.

Em igualdade, o MOBA durou entre 24 e 44 minutos (mediana 33) e produziu 194 placares de abates distintos, o mais frequente em 9 de 512 jogos. O FPS durou entre 25,5 e 52,7 minutos (mediana 37,4), com 28 placares distintos e frequência máxima de 38 em 512. Quem perdeu o primeiro confronto ou round venceu a partida em 41,02% no MOBA e 45,31% no FPS. Domínio, pelo critério da amostra histórica, ocorreu em 9,38% e 6,64%.

| Função | Nota P10 / mediana / P90 | Função | Nota P10 / mediana / P90 |
| --- | --- | --- | --- |
| Top | 5,50 / 6,38 / 7,31 | Entry | 7,40 / 8,90 / 10,00 |
| Jungle | 5,82 / 6,76 / 7,69 | AWPer | 6,65 / 8,23 / 9,85 |
| Mid | 5,87 / 6,78 / 7,64 | IGL | 6,90 / 8,64 / 10,00 |
| ADC | 5,46 / 6,37 / 7,27 | Support | 6,42 / 7,69 / 8,91 |
| Support | 5,99 / 7,11 / 8,26 | Lurker | 6,26 / 7,90 / 9,29 |

A tabela de notas usa os titulares de A em 512 partidas entre iguais. Entry e IGL alcançam o teto já no percentil 90, o que limita a distinção entre as melhores atuações. Esta amostra cobre titulares em mapas completos. Não mede reservas ou trocas durante um mapa.

### Integridade e interpretação

Todos os mapas passaram pelas verificações de ordem cronológica, vitória final, progressão do placar, abates e mortes por equipe. No MOBA, os marcos de luta e objetivo correspondem aos eventos e os objetivos agregados das fases batem com a cronologia. No FPS, os rounds reconstituem o placar, os estados finais de sobrevivência reconstituem as mortes individuais e as vitórias respeitam o encerramento do mapa. As séries seguem os mapas vencidos e a rotação FPS não repete mapas.

O JSON emitido por cada comando contém resultados por cenário, contagens de cada placar, distribuição de duração e notas por função. Os resultados descrevem esses elencos, seeds e formatos. Afinidade é a calculada pelo motor a partir dos atributos. Temporadas, draft de campeões, veto manual e substituição no decorrer de um mapa não fazem parte desta bateria.

### Cobertura funcional

| Item | Entrega no jogo |
| --- | --- |
| #10 Calibração | Cenários pareados, mapa a mapa e em séries, reproduzíveis pelos comandos acima. |
| #11 Fases do MOBA | Fases pelo minuto simulado, com transições aos 12 e 30 minutos. O relatório inclui as fases alcançadas. |
| #22 Especialidades FPS | Afinidade pelos atributos dos titulares, histórico por mapa e configuração tática salva nos novos resultados. A rotação existente continua em uso nas séries. |
| #38 Adversário | Frequência de planos, mapas, período observado e indicação de amostra pequena. |
| #41 Estratégias | Seleção no pré-jogo, descrição e encaixe do plano nos titulares. |
| #55 Recomendações | Sugestão contextual baseada no elenco e no mapa disponível. A comissão principal ainda carece de atributos individuais de análise tática. |
| #68 Avaliação | Notas registradas por função com eventos, pesos e contexto para a versão de cálculo conhecida. A unidade de participação é um mapa completo. |
| #80 Fatores do resultado | Preparação, objetivos por fase, fechamento de rounds e jogadas consultáveis no registro. |
| #82 MOBA 2D | Mapa central, equipes e destaque na zona registrada do confronto ou objetivo. |
| #83 FPS 2D | Cinco mapas, lados, sobreviventes e estado da bomba conforme o marco selecionado. |
| #84 Cronologia | Eventos até o marco exibido, em ordem estável, com navegação por teclado. |
| #92 Placar | Súmula por mapa, placar da série, MVP, estatísticas individuais e acesso ao perfil do atleta. Oficiais, amistosos e scrims têm históricos separados. |
| #101 IA | Plano ligado ao perfil de atributos do elenco. O mapa desempata planos FPS com encaixe técnico equivalente. |

A transmissão abre fora da navegação da carreira. Preparação e pós-jogo têm ações distintas. Pausar, mudar velocidade, avançar marcos e reabrir a súmula consultam o resultado já registrado. O arquivo mantém placares anteriores e apresenta os detalhes disponíveis para cada partida.

**Capturas de validação** em navegador com elencos isolados e resultados produzidos pelo simulador.

| Tela | Notebook | Desktop |
| --- | --- | --- |
| MOBA | [1366 × 768](qa/partidas-v1-5/moba-1366x768.png) | [1920 × 1080](qa/partidas-v1-5/moba-1920x1080.png) |
| FPS | [1366 × 768](qa/partidas-v1-5/fps-1366x768.png) | [1920 × 1080](qa/partidas-v1-5/fps-1920x1080.png) |
| Súmula MOBA | [1366 × 768](qa/partidas-v1-5/pos-moba-1366x768.png) | [1920 × 1080](qa/partidas-v1-5/pos-moba-1920x1080.png) |
| Súmula FPS | [1366 × 768](qa/partidas-v1-5/pos-fps-1366x768.png) | [1920 × 1080](qa/partidas-v1-5/pos-fps-1920x1080.png) |

## Rastreamento individual no MOBA

Partidas novas armazenam dez trajetórias no próprio resultado. Cada amostra contém segundo de jogo, posição no espaço lógico da arena (640 × 400) e vida de 0 a 100. Os participantes, vítimas e assistentes vêm da mesma resolução de combate usada pelo placar. Uma troca simultânea permite que um jogador contribua e também morra naquele confronto. O sorteio de vítimas agora é sem reposição dentro de cada troca.

O motor conduz os atletas por rotas conectadas entre base, rota de função e local do confronto. As funções têm posições de formação distintas. A resolução usa vida inicial de 100, dano de abertura de 18 + 4 por baixa da própria equipe e dano adicional de 8 + 2 por baixa nos sobreviventes. Uma eliminação esgota a vida, e o retorno ocorre na base 24 segundos depois quando a partida continua. Sobreviventes recuperam até 25 pontos após 60 segundos e concluem a recuperação na rotação seguinte. São regras agregadas do UEM. O motor esportivo existente define quem vence as trocas, sem aplicar a vida ou as coordenadas como um segundo bônus de força.

A reprodução avança pelo relógio do resultado. O modo padrão interpola deslocamentos entre pontos gravados. Pausa conserva o instante, mudança de velocidade altera o ritmo da exibição e o modo de movimento reduzido mostra os pontos registrados. A vida muda nos instantes registrados. Os relatórios e os replays de partidas antigas continuam usando os dados disponíveis no save.

### Verificação dos itens selecionados

| Item | Estado nesta revisão |
| --- | --- |
| #10 Calibração | Laboratório executado com pares invertidos, cenários de preparo e séries. |
| #11 Fases do MOBA | Fases, pressão, ouro, visão e objetivos agregados. O modelo de confronto não registra habilidades de campeão. |
| #22 Especialidades FPS | Afinidade por atributos, rotação na série e configuração histórica do mapa. |
| #38 Preferências | Histórico público, quantidade e período das observações. |
| #41 Estratégias | Seis opções por modalidade conectadas ao motor. |
| #55 Recomendações | Parcial. Sugestão pelos atributos dos titulares e pelo mapa. A preparação não recebe atributos individuais do treinador principal. |
| #68 Notas por função | Pesos e ações observadas, com explicação no relatório. Sem inventar estatísticas de habilidades individuais. |
| #80 Fatores do resultado | Preparação, objetivos ou sequência de rounds, com evidência do confronto. |
| #82 Mapa MOBA | Dez trajetórias com identidade, rota, vida, eliminação e retorno nas partidas novas. |
| #83 Visão FPS | Marcos do round, lados, bomba e sobreviventes. |
| #84 Cronologia | Eventos ordenados e consultáveis. O mesmo relógio controla posições e passagem de marco. |
| #92 Placar | Notas, estatísticas, identificação e detalhes por atleta. |
| #101 Estilos da IA | Escolha pelo perfil de atributos do elenco e afinidade do mapa. Uma comissão técnica individual não faz parte dessa escolha. |

A verificação pequena de duas seeds rodou 270 mapas. A bateria principal de 80 seeds (1–80), dia 150, rodou 10.902 mapas por versão, incluindo 960 séries MD1/MD3/MD5. Os 24 cenários do MOBA e 29 do FPS foram jogados em ambas as ordens. As taxas de vitória da equipe A coincidiram antes e depois em todos os cenários avulsos. Em confrontos iguais, a primeira posição venceu 56,25% no MOBA e 42,50% no FPS nessa amostra, com durações medianas de 34 e 37,4 minutos. Com vantagem de 15 de Overall, as vitórias de A foram 80% e 80,63% respectivamente. A bateria curta não elimina a incerteza de ordem. Os resultados mais amplos da revisão anterior estão acima.

Capturas do replay em [1366 × 768](qa/partidas-v1-5/moba-1366x768.png) e [1920 × 1080](qa/partidas-v1-5/moba-1920x1080.png).
