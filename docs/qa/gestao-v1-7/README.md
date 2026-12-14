# Refinamento da gestão na V1.7

O painel agora reúne gráfico interativo e compromissos lado a lado em desktop. As propostas exibem o total em dinheiro por contrato e identificam fornecimento em produtos. Cada cartão do setup mostra a peça e abre sua categoria na loja. Os 25 testes de equipamentos e navegação passaram novamente após o ajuste final da barra de eficiência.

## Resultado por funcionalidade

| Itens | Diagnóstico inicial | Entrega |
|---|---|---|
| #3 e #72 · Projeção e folha | Parcial. Já havia projeção e alerta. Faltava consultar os vencimentos em conjunto. | Horizontes de 3, 6 e 12 meses, valores por vencimento, atrasos separados, motivo do alerta e atalhos de gestão. Vendas e prêmios futuros ficam fora. |
| #101 · Dashboard | Parcial. Totais completos, extrato limitado a 200 registros. | Extrato integral da temporada com paginação, filtros e resultado conciliável. Modalidades derivadas dos vínculos conhecidos. Sem vínculo, o lançamento aparece em Organização. |
| #11, #13 e #14 · Marcas | Regras existentes, condições pouco visíveis. | Setor, alcance, afinidade por modalidade ou região e requisito de reputação nas propostas. Regras de oferta preservadas. |
| #18 · Fornecimento | Entrega única implementada. O contrato híbrido ocultava o próximo pagamento. | Separação de quantidade, valor de referência, entrega e vencimento em dinheiro. |
| #58 · Marca | Indicadores existentes, fontes pouco visíveis. | Exposição em jogos oficiais, parcerias e ajuste regional explicam o reconhecimento. A reputação competitiva continua separada. |
| #21 e #41 · Loja e setups | Catálogo e atribuições funcionais. Confirmação e comparação incompletas. | 250 produtos preservados. Quantidade, preço confirmado, saldo previsto e proteção contra repetição. Troca mostra o impacto no treino. Estoque e componentes de kits conservados. Teto individual de 3%. |
| #40 · Sede | Quatro imagens existentes. Próximo estágio pouco explicado. | Ambientes atuais, próximo estágio e custo. As melhorias existentes têm efeito imediato. |
| #63 · Uniformes | Cancelamento e aplicações visuais divergentes. | Rascunho por variante, descarte, SVG comum e patrocínio vigente. O desenho salvo e os registros históricos permanecem intactos. |
| #89 · Expansão | Estudo considerava saldo, mas ignorava compromissos futuros e estoque livre. | Inclui assinatura, kits intermediários livres, instalação compartilhada, três folhas e menor margem diária em 90 dias. É uma consulta sem execução. |
| #92 · Perfis financeiros | Implementados e cobertos por testes. | Mantidos os perfis, regras de atraso, reserva e limite de folha existentes. |
| Delegação | Modos e teto já existiam. Alcance pouco visível. | Exibe responsável institucional, autorização e teto restante. O orçamento automático é agregado em 30 dias. |
| Logística | Débito por grupo existente. Reserva obsoleta podia bloquear a agenda. | Revalidação de confronto, modalidade, destino e data. Reservas desatualizadas ficam no histórico, sem novo débito, bloqueio ou fadiga. |

## Compatibilidade e limites

Sem migração de banco, alteração de preços ou de fórmulas esportivas. Dinheiro, contratos e estoque continuam nas tabelas existentes. Os testes usaram bancos isolados. Uma peça vinculada a atleta desligado fica livre na consulta, e a atribuição obsoleta é removida na próxima operação de setup. A propriedade durante empréstimos acompanha o contrato com a organização. A gestão automática de viagens exige estrutura de treino. Não há contratação de responsável individual, reembolso automático, obra por etapas ou abertura de divisão pelo estudo. Não se estimaram funcionários ou viagens sem valor confirmado.

## Evidências

A suíte principal passou em 302 de 302 testes com UEM_BASELINE=1 (uma temporada por modalidade no teste Alpha). A suíte inclui um teste de integração com 204 lançamentos, salário da Academy, empréstimos, inventário e vencimento de patrocínio. Build aprovado, 579 arquivos verificados, zero recursos ausentes. Permanece o aviso do Vite sobre pacotes acima de 500 kB.

Capturas feitas no Edge com componentes reais, dados de demonstração, movimento reduzido e verificação de largura. Foi conferido foco por teclado no painel. Não foi feita auditoria completa com leitor de tela.

| Tela | Notebook | Desktop |
|---|---|---|
| financeiro | [1366 × 768](financeiro-1366x768.png) | [1920 × 1080](financeiro-1920x1080.png) |
| propostas | [1366 × 768](propostas-1366x768.png) | [1920 × 1080](propostas-1920x1080.png) |
| loja | [1366 × 768](loja-1366x768.png) | [1920 × 1080](loja-1920x1080.png) |
| setup | [1366 × 768](setup-1366x768.png) | [1920 × 1080](setup-1920x1080.png) |
| sede | [1366 × 768](sede-1366x768.png) | [1920 × 1080](sede-1920x1080.png) |
| camisa | [1366 × 768](camisa-1366x768.png) | [1920 × 1080](camisa-1920x1080.png) |

## Arquivos envolvidos

- Interface financeira em Finances.tsx, FinanceCashChart.tsx e styles.css.
- Loja e setups em EquipmentShop.tsx, equipment-shop.css e equipment.ts.
- Sede e uniformes em Headquarters.tsx, headquarters.css, UniformEditor.tsx, uniform-editor.css e JerseyFabric.tsx.
- Projeções e patrocínios em finance-projection.ts e finance.ts.
- Delegação e viagens em CareerOperations.tsx e operations.ts.
- Leitura e validação de operações em repository.ts e worker.ts.
- Regressões em equipment.test.ts, finance-dashboard.test.ts, finance-management.test.ts, finance-projection.test.ts, operations.test.ts, training-week.test.ts, uniform-headquarters.test.ts e view-navigation.test.ts.
