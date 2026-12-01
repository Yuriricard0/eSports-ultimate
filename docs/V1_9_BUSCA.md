# V1.9 · Bloco 6

A busca abre pela navegação da carreira ou com Ctrl+K / Command+K. Jogadores e organizações usam o diretório já exibido no jogo. Jogadores da Solo Queue ficam no fluxo de scouting. A categoria Equipe técnica representa o estado da especialização de jovens da Academy, sem nomes fictícios adicionais.

O worker mantém apenas um índice de títulos, ano e região dos campeonatos da carreira ativa. A consulta de notícias usa título e resumo no SQLite, limita a seis resultados públicos e preserva a regra de privacidade dos saves antigos. A interface aguarda 220 ms entre buscas remotas e descarta respostas de consultas anteriores. Os atalhos abrem as telas existentes.

Na criação, Casual, Padrão, Desafiador e Realista exibem o caixa inicial e seu efeito na gestão. Os quatro orçamentos, os identificadores armazenados e o padrão de criação são os já aplicados pelo jogo. A escolha não entra nas fórmulas de simulação. Os arquivos principais são `GlobalSearch.tsx`, `career-search.ts`, `career.ts`, `App.tsx`, `News.tsx` e o worker SQLite.
