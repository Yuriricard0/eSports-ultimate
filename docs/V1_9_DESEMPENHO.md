# V1.9 · Bloco 4

- `worker.ts` percorre os atletas para evolução e adaptação apenas quando há um ciclo mensal ou uma adaptação prevista. Os dias continuam sendo processados individualmente. `news.ts` preserva a linha de base da notícia de evolução mesmo quando recebe o mesmo elenco antes e depois. A gravação verifica a presença do mundo sem copiar o JSON antigo e separa atletas gerados e importados em uma passagem.
- `CareerDashboard.tsx` e `CareerCalendar.tsx` consultam apenas a temporada mais recente e amistosos pendentes. A consulta completa permanece disponível em `repository.ts` para partidas históricas, rankings e troféus.
- `Players.tsx` reutiliza filtros e ordenação entre páginas, calcula a chave de ordenação uma vez por jogador e encerra a busca de oportunidades após preencher os três destaques. `WorldDirectory.tsx` reutiliza o filtro do catálogo. `Competitions.tsx` mostra 20 resultados por página no histórico de títulos.

## Antes e depois

Comando e cenário do [Bloco 1](V1_9_BASELINE.md). A referência foi repetida imediatamente antes das mudanças de calendário no mesmo Windows e Node 24. O resultado posterior é o da rodada final. Valores de etapas são acumulados sobre os avanços do cenário.

| Medida | MOBA antes → depois | CS2 antes → depois |
| --- | ---: | ---: |
| Avanço integral de 1 dia | 181 → 165 ms | 158 → 158 ms |
| Avanço integral de 30 dias | 557 → 455 ms | 512 → 465 ms |
| Desenvolvimento e rotinas diárias | 2,79 → 2,00 s | 2,13 → 1,80 s |
| Gravação de atletas | 2,44 → 2,07 s | 1,45 → 1,35 s |
| Uma temporada, incluindo verificações e recarga | 17,44 → 16,24 s | 9,40 → 10,84 s |

Uma rodada intermediária registrou 609 ms no avanço de 30 dias de CS2 e 8,61 s na temporada. O tempo integral teve variação, especialmente em CS2. Os dados acima sustentam ganhos específicos nas etapas medidas, sem estimar aceleração uniforme da carreira.

Na abertura da segunda temporada, cinco consultas de cada tipo compararam o histórico completo e a consulta da Agenda no mesmo banco. As respostas incluíram exatamente a mesma temporada atual. A mediana no worker caiu de 35 para 1 ms em MOBA e de 25 para 1 ms em CS2. O JSON caiu de 3.348.537 para 70.897 bytes em MOBA e de 2.598.851 para 17.231 bytes em CS2, medidos antes da serialização entre navegador e worker.

Os cenários verificaram transição, agenda pendente, backup e restauração. As alterações de interface foram verificadas por testes de componentes. A renderização em navegador real e o carregamento sob demanda dentro dos portais históricos completos seguem sem medição.
