# V1.9 · Bloco 2

O worker mantém os pontos em `/recovery.sqlite`, separado de `/careers.sqlite` no armazenamento privado do navegador. Uma nova temporada após a primeira gera um ponto após a gravação. O jogador pode criar pontos em Carreiras salvas. A rotação guarda até três versões recentes por carreira e limita os arquivos armazenados a 96 MiB no total. A remoção de cópias antigas e a inserção da nova fazem parte da mesma transação.

Antes de alterar um esquema antigo, o worker tenta criar um ponto de migração. As etapas existentes preservam a migração transacional do calendário e dos contratos, seguidas pela instalação transacional do esquema atual com verificação SQLite antes de registrar a versão. A importação inicializa o financeiro da cópia dentro da própria restauração.

Pontos manuais e de temporada armazenam a carreira selecionada em SQLite compactado com gzip. Pontos de migração capturam o banco inteiro. Pontos antigos em SQLite sem compactação continuam legíveis com seus metadados originais. A recuperação sempre cria novos identificadores e preserva as carreiras atuais.

O orçamento rotativo de 96 MiB usa o tamanho efetivamente armazenado. Uma cópia compactada acima desse orçamento pode ser exportada para um arquivo externo pela tela de carreiras, que oferece exportação individual e do banco inteiro. A importação web aceita SQLite e backups gzip, grava a origem em blocos no armazenamento privado e restaura os registros em uma transação. O importador legado do Godot mantém os 128 MiB.

A importação precisa de espaço para a cópia temporária, os registros restaurados e o jornal transacional do SQLite. A exportação ainda materializa o arquivo SQLite em memória. Os limites reais variam conforme a cota e a memória disponíveis no navegador. Limpar os dados do site pode remover o save e os pontos locais simultaneamente.
