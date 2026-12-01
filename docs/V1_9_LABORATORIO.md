# V1.9 · Bloco 3

## Executar e comparar

Use o terminal na raiz do projeto, com Node 24, e escolha `MOBA` ou `CS2`, `1`, `5`, `10`, `25`, `50` ou `100` temporadas e uma seed inteira de `0` a `4294967295`.

```powershell
npm run lab -- CS2 1 20261120 cs2-a.json
npm run lab -- CS2 1 20261121 cs2-b.json
npm run lab -- --compare cs2-a.json cs2-b.json
```

Sem indicar arquivo, o relatório JSON sai na saída padrão. O progresso sai na saída de diagnóstico. A ferramenta recusa sobrescrever arquivos. Digite `Q` e pressione Enter para cancelar entre operações do motor e guardar as temporadas concluídas no relatório parcial. Um avanço ou uma partida em execução precisa terminar primeiro. Falhas produzem relatório parcial e código de saída diferente de zero.

O laboratório abre SQLite em memória no processo do terminal e executa os comandos reais do worker. Ele não abre o banco do navegador e não usa seu mecanismo de backups. O cenário inicial é Brasil, dificuldade Fácil, com contratação de jogadores livres, renovação e aceitação de patrocínios por regras fixas. Cada relatório registra versão, seed, catálogo e revisão das regras usadas. Compare cenários da mesma modalidade, país e dificuldade. A comparação mostra diferenças por temporada em saldo, talentos, transferências, títulos, organizações e tamanho do banco.

## Ler os resultados

- Valores financeiros ficam em centavos. Transferências da IA são contadas pelos negócios assinados, e as movimentações do clube simulado aparecem separadamente por tipo. Vencimentos da IA em atraso indicam pressão financeira, pois o jogo não possui estado de falência. O relatório também conta contratações e renovações impedidas pelo orçamento e derrotas administrativas por falta de escalação elegível. O laboratório segue as regras do motor nesses casos.
- As classificações usam a ordem registrada pelo motor. Uma zebra é uma vitória contra equipe com força de abertura pelo menos dez pontos maior, excluindo resultados administrativos. Uma organização é considerada inativa no relatório se não tiver atleta ativo vinculado no fechamento.
- Os erros incluem integridade SQLite, referências desconhecidas de atletas, IDs duplicados de organizações, contratos inválidos, atributos fora de 1–100 e competições pendentes quando o cenário falha. O limite de 160 operações por temporada interrompe o teste quando o calendário não converge.
- Os alertas estatísticos incluem mediana de transferências da IA pelo menos 50% acima da edição anterior com cinco negócios em cada edição, um ano sem novos atletas ativos, atleta ativo com 40 anos ou mais e banco com pelo menos o dobro do tamanho anterior e 8 MiB adicionais. Eles sinalizam padrões para investigação.
- O tamanho do SQLite inclui páginas alocadas. A contagem de notícias usa as entradas persistidas pelo próprio motor. O processo executa cada cenário por vez e pode consumir memória e tempo significativos em simulações longas.

## Validação inicial

Uma temporada de MOBA e uma de CS2 foram concluídas. Duas execuções de uma temporada de CS2 com a seed `20261120` produziram métricas iguais. O cenário CS2 de cinco temporadas com a seed `20261121` chegou ao dia 1795. Na quinta temporada, foram contabilizadas 45 propostas de contratação bloqueadas pelo orçamento, 19 tentativas de renovação bloqueadas e sete resultados administrativos. O cenário concluiu sem erro de integridade registrado. Um pedido de cancelamento interativo foi testado na opção de 100 temporadas. As execuções completas de 10 a 100 temporadas ficam para a validação de longa duração.
