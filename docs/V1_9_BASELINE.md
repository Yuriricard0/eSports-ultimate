# V1.9 · Bloco 1

## Fluxo auditado

| Sistema | Entrada e integração |
| --- | --- |
| Calendário | `src/persistence/worker.ts` recebe `advance`; `competitions.ts` limita o avanço pelo próximo compromisso e `calendar.ts` consolida o período em uma transação. Se surgir um novo confronto no meio do lote, o worker reverte e repete até a data correta. |
| Atletas e organizações | `development.ts` calcula evolução e condição; `generation.ts` e `renewal.ts` sustentam geração e renovação do universo; `dynamic-world.ts` registra novas organizações. |
| Partidas e temporadas | `matches.ts` é a entrada do simulador; `competitions.ts` agenda e resolve confrontos; `competition-store.ts` persiste edições e resultados. |
| Mercado e caixa | `market-interest.ts` determina abordagens; o worker integra negociação, folha, patrocínios, logística e o caixa de rivais de `ai-finance.ts`. `finance.ts` contém o registro financeiro. |
| Saves e notícias | O worker mantém SQLite no armazenamento privado do navegador; `backup.ts` valida importações. `news.ts` sincroniza fatos e histórico, com paginação na leitura. |
| Interface | `src/app/App.tsx` abre a carreira e encaminha às telas React. `Players.tsx` e `WorldDirectory.tsx` paginam os itens renderizados. |

## Referência inicial

No PowerShell, a partir da raiz do projeto, execute `$env:UEM_BASELINE='1'; node --test tests/alpha-career.test.ts`. Para voltar ao teste padrão de seis temporadas, use `Remove-Item Env:UEM_BASELINE`.

O cenário usa seed `20261119`, catálogo e atletas do projeto, Brasil, dificuldade Fácil, comandos reais do worker e SQLite nativo em banco temporário. Mede avanços completos de 1 e 30 dias antes da competição e depois joga uma temporada por modalidade. Dados do Windows com Node `24.13.0`, registrados antes de qualquer otimização.

| Medida | MOBA | CS2 |
| --- | ---: | ---: |
| Avanço integral de 1 dia | 173 ms | 216 ms |
| Avanço integral de 30 dias | 512 ms | 554 ms |
| Temporada, incluindo recarga e verificações | 18,08 s | 10,65 s |
| Partida oficial, média por comando | 326 ms | 228 ms |
| Lista de atletas, média no worker | 109 ms | 97 ms |
| Consulta de carreiras após reabrir o banco | 29 ms | 36 ms |
| Backup binário da carreira | 19,02 MiB | 17,35 MiB |
| Memória residente ao fim do cenário | 673 MiB | 659 MiB |

Os maiores tempos acumulados no calendário foram desenvolvimento e rotinas diárias (2,90 s / 2,07 s) e gravação de atletas (2,51 s / 1,41 s). Etapas são amostradas pelo teste, sem painel ou dados gravados na carreira. Tempos incluem trabalho revertido quando há repetição do avanço. A memória é do processo de testes, com cenários sequenciais. Renderização React, memória isolada por carreira e armazenamento privado no navegador ainda precisam de medição própria.

## Parâmetros de referência

- `maximumTrainingEfficiency`, em `development.ts`, é o teto compartilhado do treino. O motor usa multiplicador de 1,00 a 1,12. Instalações, treinador e equipamentos continuam sujeitos ao mesmo teto de 12%.
- `marketLimits`, em `market-interest.ts`, já centralizava o calendário de abordagens. A configuração tipada preserva o ciclo de 7 dias, até 2 propostas por clube e atleta por janela de 30 dias, 35 dias para repetição, 60 dias após recusa e expiração padrão de 14 dias. Os intervalos são expressos em dias de jogo e os limites em contagens inteiras.
