# V1.9 · Bloco 2

O worker mantém os pontos em `/recovery.sqlite`, separado de `/careers.sqlite` no armazenamento privado do navegador. Uma nova temporada após a primeira gera um ponto após a gravação. O jogador pode criar pontos em Carreiras salvas. A rotação guarda até três versões recentes por carreira e limita os arquivos armazenados a 96 MiB no total. A remoção de cópias antigas e a inserção da nova fazem parte da mesma transação.

Antes de alterar um esquema antigo, o worker tenta criar um ponto de migração. As etapas existentes preservam a migração transacional do calendário e dos contratos, seguidas pela instalação transacional do esquema atual com verificação SQLite antes de registrar a versão. A importação inicializa o financeiro da cópia dentro da própria restauração.

O arquivo SQLite contém todas as carreiras da data de captura. A restauração de um ponto de temporada ou manual copia apenas a carreira indicada. Um ponto de migração permite copiar todas. A recuperação sempre cria novos identificadores. Verificação e exportação leem a cópia em modo somente leitura.

O limite de 96 MiB cobre os arquivos armazenados. Cotas reais, memória e espaço disponível dependem do navegador. A limpeza dos dados do navegador pode remover saves e cópias locais simultaneamente. A exportação externa continua disponível na tela de saves.
