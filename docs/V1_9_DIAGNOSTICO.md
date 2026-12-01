# V1.9 · Bloco 7

Na navegação da carreira, abra **Diagnóstico da carreira** e selecione **Executar diagnóstico**. A inspeção é sob demanda e de leitura. O relatório distingue erros de integridade de avisos a investigar e mantém as contagens completas. A exportação JSON guarda até 80 ocorrências, com erros primeiro, versão, esquema, dia, modalidade e referências técnicas. Não inclui nomes da carreira, saldos, textos de notícias, conteúdo de contratos ou dados externos ao jogo. A verificação estrutural do SQLite cobre o banco local. As verificações de domínio são limitadas à carreira selecionada.

O diagnóstico cruza universo e catálogo, datas e sobreposições contratuais, cotações e movimentos do mercado, saldo e lançamentos, inscrições, confrontos, premiações e histórico. Uma partida atrasada, referência histórica fora do catálogo ou edição sem série pronta pode ter uma explicação legítima. A interface indica o contexto e preserva os dados para investigação.

## Regressão e integração

| Cenário | Cobertura |
| --- | --- |
| Criação, calendário, simulação e transição | `career.test.ts`, `calendar.test.ts`, `matches.test.ts`, `competition-worker.test.ts` |
| Mercado, contratos, Academy e geração dinâmica | `market-worker.test.ts`, `academy-worker.test.ts`, `dynamic-world.test.ts` |
| Título, prêmio, finanças e arquivo | `competition-worker.test.ts`, `view-navigation.test.ts` |
| Operações financeiras e patrocínios | `finance.test.ts`, `operations.test.ts`, `ai-finance.test.ts` |
| Save anterior, migração, recarga e recuperação | `backup.test.ts`, `recovery-worker.test.ts`, `alpha-career.test.ts` |
| Diagnóstico, relatórios compactos e privacidade | `career-diagnostics.test.ts` |

## Verificação para publicação

Na raiz do projeto, com Node 24, execute `npm run verify:release`. O comando roda a suíte de testes, as jornadas de seis temporadas de MOBA e CS2, a checagem TypeScript, a build e a inspeção dos recursos offline. Para a jornada completa, rode sem `UEM_BASELINE=1`. A verificação é local e não faz publicação. A revisão visual no navegador e a verificação das cotas reais de armazenamento continuam separadas do SQLite usado pelos testes.
