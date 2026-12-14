# UEM News · Refinamento V1.8

## Escopo e resultado

| Itens | Antes | Agora |
|---|---|---|
| #1, #4 e #60 | Cinco veículos e tipos editoriais já existiam. | Identificação visual da fonte, manchetes determinísticas por série, fase e competição. Decisões administrativas ficam separadas de vitórias disputadas. |
| #11, #22 | Feed social sem acesso ao artigo, expectativa pouco mensurável. | Autoria, reação e vínculo à matéria pública. Meta registrada por temporada na modalidade da carreira, progresso por vitórias, playoffs, finais e títulos. A divisão de acesso tem como teto os playoffs. |
| #31, #43 | Critérios de rivalidade e marca única de resposta já existentes. | Histórico por modalidade e séries disputadas. Três confrontos e pelo menos uma eliminatória. Entrevistas consideram adversário e contexto, com opções de resposta, delegação e recusa. |
| #51, #53 | Um nível de indício. | Expiração pública permite especulação de baixa força. Renovação anterior publicada do mesmo vínculo eleva para média. Assinatura e aposentadoria podem resolver a história em 30 dias. Silêncio encerra sem confirmação. |
| #61, #108 | Vínculos por notícia, atleta e confronto, com alcance limitado. | Fonte e evidência do rumor permanecem acessíveis. Reações apontam à origem. Capítulos ligados por IDs, sem inferir causalidade pela data. |
| #80, #104 | Cotas e chaves de publicação existentes. | Mantidas cotas por período e modalidade, limite social e chaves únicas. A marcação das entrevistas é transacional. |
| #84, #85 e #87 | Resumo e agrupamento existentes. O resumo exibia cinco decisões. | Prazos visíveis e lista completa, acesso a inscrição e proposta comercial, propostas recebidas e renovação no elenco. Negociações e contratos abrem a seção correspondente, sem aceitar ou gastar. |
| #91 | Arquivo simples e dependente da cobertura histórica. | Edição de encerramento com campanha, mudanças públicas, participação comprovada e cenário. Arquivos incompletos sinalizados. Não se extrapolam atributos antigos. |
| #110 | Testes editoriais e de persistência existentes. | Cobertura de vínculos, gravação, recarga, contextos de navegação, variação de texto, metas, ciclos e reversão de falha. |
| Novas organizações | Fundação e contratação na virada já implementadas. | Testes verificam vínculo competitivo, patrimônio, elenco, notícia e rollback em caso de falha. Regras de entrada e elegibilidade mantidas. |
| Popularidade | Índice por região e modalidade sem explicação do cálculo. | Temporada, variação, organizações, séries, títulos internacionais e contribuição comercial. Base 50, intervalo 25–85 e variação de até 3 pontos por temporada. Sem novos efeitos econômicos. |

## Exemplos observados em testes

- “Copa · Aurora surpreende Rival na final” com “Aurora 2 × 1 Rival · MD3”.
- “Dia 4 · Aurora 2 × 1 Rival · eliminatória” no histórico de rivalidade.
- “Nasce a Ferronexo Esports, com vaga em ‘Circuito Desafiante’”. O teste de fundação encerrou a temporada anterior artificialmente para isolar a virada.
- Na cópia restaurada, a renovação pública de Nyx e o término do vínculo sustentaram um rumor de força média. A consulta não mudou a negociação.

## Capturas de componentes reais

Edge com dados descartáveis, movimento reduzido, conferência de largura, foco por Tab, abertura de contexto social e Escape. A retrospectiva usa uma temporada de teste com cobertura parcial. As telas não representam um save pessoal. Não houve auditoria com leitor de tela.

| Tela | Notebook | Desktop |
|---|---|---|
| central | [1366 × 768](central-1366x768.png) | [1920 × 1080](central-1920x1080.png) |
| noticias | [1366 × 768](noticias-1366x768.png) | [1920 × 1080](noticias-1920x1080.png) |
| rede | [1366 × 768](rede-1366x768.png) | [1920 × 1080](rede-1920x1080.png) |
| mensagens | [1366 × 768](mensagens-1366x768.png) | [1920 × 1080](mensagens-1920x1080.png) |
| retrospectiva | [1366 × 768](retrospectiva-1366x768.png) | [1920 × 1080](retrospectiva-1920x1080.png) |

## Arquivos e compatibilidade

- Interface em src/app/News.tsx, news.css, App.tsx, CareerCalendar.tsx e Finances.tsx.
- Regras em src/game-core/news.ts, news-social.ts, news-editorial.ts, news-stories.ts, news-communications.ts, news-retrospective.ts e dynamic-world.ts.
- Integração em src/persistence/worker.ts. Testes em tests/news.test.ts, news-worker.test.ts, news-navigation.test.ts e dynamic-world.test.ts.

Sem dependências, migração, serviços externos, novos prêmios ou penalidades. A sessão mantém um índice dos confrontos anteriores sem mapas nem estatísticas individuais. Após a primeira sincronização, relê a temporada atual e revisita o último dia processado para incluir ações do mesmo dia. A virada recompõe o índice e o arquivo de rivalidades completo é consultado sob demanda. Carreiras extensas ainda têm custo na primeira consulta, nas buscas SQL e na mudança de temporada. Sem benchmark de 25 ou 50 temporadas. Detalhes de popularidade ausentes em saves antigos não são fabricados.

## Verificação final

309 de 309 testes passaram em 105 segundos com UEM_BASELINE=1 (uma temporada Alpha por modalidade). Build e verify:build aprovados, 579 arquivos, 77 MiB, zero ausentes. O Vite sinalizou pacotes acima de 500 kB. A duração da suíte não é uma medição da velocidade do jogo.
