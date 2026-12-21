# Registro de incidentes do harness

As entradas descrevem erros de implementação ou orientação observados em ensaios descartáveis. Cada prevenção é rastreável a um commit desta entrega. Os casos são reproduzíveis com dados sintéticos.

## 1. Bootstrap omitiu a geração do cliente Prisma — 09/12/2026

**Ocorrência.** Na primeira tentativa de automatizar a subida do legado, a preparação instalou dependências, aplicou migrations e executou a seed sem gerar o cliente. A seed encerrou com `@prisma/client did not initialize yet`. Em 21/12, a nova reprodução da subida legada também demonstrou que repetir a seed falhava com `P2002` por e-mail duplicado.

**Prevenção.** O ambiente passou a instalar pelo lockfile, gerar explicitamente Prisma antes de iniciar a aplicação e executar migrations e seed em etapas verificadas. A seed usa transação, upsert de contas e identidade estável dos chamados iniciais. O comando só anuncia o ambiente após a disponibilidade dos serviços.

**Verificação.** Em uma cópia nova, execute `./project up` duas vezes. As duas operações devem completar, conservar as três contas e permitir consultar a saúde da API. A segunda subida validada conservou três usuários e três chamados antes de executar a suíte externa.

**Commit:** `dea5290db6a9288ac68968595dfbd05258027125` (`harness/up.mjs`, `harness/local-env.mjs`, `api/Dockerfile`, `api/prisma/seed.ts`).

## 2. Lint ignorava variáveis em arquivos tratados como scripts — 21/12/2026

**Ocorrência.** O primeiro gate de lint usava os diagnósticos TypeScript sem forçar a interpretação dos arquivos de fontes como módulos. Um arquivo novo contendo `const sobra = 1`, sem import ou export, produziu G10 por arquivo sem uso, mas omitiu G2. Assim, a regra de lint estava incompleta.

**Prevenção.** O programa TypeScript do gate passou a tratar as fontes como módulos e examinar os diagnósticos de cada arquivo. A inspeção por símbolo também cobre imports ociosos com prefixo `_`.

**Verificação.** Em clone descartável, crie `api/src/services/sem-import.ts` com `const sobra = 1` e rode `./project gates`. A saída deve incluir `G2 api/src/services/sem-import.ts` e o diagnóstico TS6133. Remova o arquivo após o ensaio. A reprodução independente detectou ambos os gates relevantes após a correção.

**Commit:** `112de5936aedd925fcce3cb0edfe4c55735d310c` (`harness/gate-source.mjs`).

## 3. Hook verificava a árvore de trabalho em vez do índice Git — 21/12/2026

**Ocorrência.** Uma revisão do hook anterior preparou no índice uma atribuição de texto a um `number` e depois corrigiu apenas a árvore de trabalho. A tentativa real de commit em clone descartável imprimiu `G1–G12 passaram` e gravou código inválido, pois a verificação lia os arquivos do disco.

**Prevenção.** O hook agora materializa os blobs do índice em um diretório temporário e executa os mesmos gates nesse conteúdo, reaproveitando as dependências instaladas pela própria worktree. O snapshot é removido ao encerrar.

**Verificação.** Em clone descartável, prepare uma alteração inválida em `api/src/main.ts`, corrija a cópia no disco sem atualizar o índice e tente commitar. O hook deve emitir TS2322 em G1 e preservar HEAD. A repetição independente bloqueou o commit, inclusive quando a árvore de trabalho estava corrigida.

**Commit:** `112de5936aedd925fcce3cb0edfe4c55735d310c` (`.githooks/pre-commit`, `harness/gates.mjs`).

## 4. Gate de fronteiras não reconhecia formas alternativas de importação — 21/12/2026

**Ocorrência.** Em um ensaio inicial, um serviço carregou Express por um alias de `require` sem G6. A revisão posterior demonstrou outras lacunas do gate de origem: um import do front para um arquivo da API com o sufixo Vite `?raw` não acusava G8, e um serviço que lia ambiente por um alias de `node:process` não acusava G5.

**Prevenção.** A análise dos módulos passou a resolver aliases estáticos, imports de tipo, reexports, referências a `node:process` e os sufixos de recursos do Vite. A regra usa a localização efetiva dos módulos, com diagnósticos vinculados ao arquivo que viola a fronteira.

**Verificação.** Em clone descartável, aplique isoladamente um alias de `require` que carregue Express num serviço, um import relativo de arquivo da API com `?raw` no front e um alias de `node:process` que leia `env` num serviço. Rode `./project gates` após cada alteração e confira os IDs G6, G8 e G5. As novas rodadas independentes detectaram as três formas, além das verificações de arquivos sem uso. Remova as fixtures ao terminar.

**Commit:** `112de5936aedd925fcce3cb0edfe4c55735d310c` (`harness/gate-source.mjs`, `api/knip.json`, `web/knip.json`).

## 5. Cobertura de código morto e declarações locais incompleta — 21/12/2026

**Ocorrência.** O gate inicial limitava o Knip à pasta `src/`, omitindo um módulo novo e sem uso na raiz do web. Outro ensaio mostrou uma declaração local `.d.ts` com parâmetro de tipo inválido que era ignorada devido a `skipLibCheck`.

**Prevenção.** A configuração do Knip passou a cobrir os arquivos dos dois projetos, com exclusões limitadas a artefatos gerados. O gate de tipos verifica as declarações pertencentes ao projeto. Diagnósticos de bibliotecas instaladas não substituem a análise das fontes locais.

**Verificação.** Em clone descartável, crie um módulo órfão na raiz de `web/` e um `.d.ts` inválido dentro de `api/src/`. A nova rodada emitiu G10 para o módulo órfão e G1/TS2344 para a declaração local. Remova as fixtures e confirme o gate limpo.

**Commit:** `112de5936aedd925fcce3cb0edfe4c55735d310c` (`harness/gate-source.mjs`, `api/knip.json`, `web/knip.json`).

## 6. Primeiro isolamento deixou o endereço fixo nas rotas de anexos — 21/12/2026

**Ocorrência.** A avaliação independente da primeira fase (`dea5290`) autenticou o cliente no front isolado e confirmou a triagem Financeiro/Urgente em 3,713 s. Ao enviar um `.txt`, o navegador tentou acessar `http://localhost:4000/api/tickets/.../attachments` e exibiu `Failed to fetch`. As operações de anexos ainda tinham caminhos próprios de requisição, fora do cliente HTTP já ajustado.

**Prevenção.** Upload e download passaram a consumir a mesma configuração de origem utilizada pelas demais chamadas. G12 identifica URLs absolutas de loopback fora da configuração do front. O contrato da API de anexos e o comportamento da interface permanecem os originais.

**Verificação.** Em duas worktrees, entre no front da primeira cópia, crie um chamado e envie um `.txt` pelo formulário. O arquivo deve aparecer no diretório de anexos daquela instância. A segunda instância deve conservar seu próprio diretório e suas próprias operações.

**Commit:** `112de5936aedd925fcce3cb0edfe4c55735d310c` (`web/src/api/tickets.ts`, `web/src/pages/TicketDetailPage.tsx`, `harness/gate-source.mjs`).

## 7. O harness assumiu disponibilidade do pool automático de redes Docker — 21/12/2026

**Ocorrência.** Na homologação independente da fase de ambiente, duas subidas da primeira cópia passaram. A segunda worktree falhou ao criar sua rede com `all predefined address pools have been fully subnetted`. A primeira subida de outra avaliação limpa reproduziu o mesmo erro. Os demais projetos em execução foram preservados.

**Prevenção.** O harness reserva uma rede exclusiva, identificada e rotulada por cópia. Quando o pool automático está esgotado, o Docker seleciona atomicamente uma sub-rede dedicada de um conjunto de blocos `/28`. Conflitos de endereçamento são tratados por nova tentativa. A descida remove apenas a rede pertencente à instância, sem derrubar redes de outros projetos.

**Verificação.** O ensaio criou quatro redes simultâneas com identidades diferentes: duas receberam sub-redes automáticas e duas usaram o fallback. As quatro tinham blocos distintos e foram removidas ao encerrar. Também foi verificado o ciclo de subida, descida, segunda descida e nova subida do ambiente.

**Commit:** `04d9fcabacc4abf9482fa219eb6a9163ce2891a9` (`harness/local-env.mjs`, `harness/up.mjs`, `infra/compose.yaml`).

## 8. Análise de ambiente e dependências opcionais confundia casos de callbacks e comandos — 21/12/2026

**Ocorrência.** A última revisão descobriu que um serviço podia ler o ambiente por meio de `import('node:process').then(p => p.env.PORT)` sem gerar G5. O diagnóstico de dependências opcionais também considerava qualquer palavra de um script npm como um executável; assim, uma dependência chamada `build` acabava considerada usada pelo argumento de `vite build`. Os dois casos foram reproduzidos em cópia descartável antes da correção.

**Prevenção.** A interpretação estática passou a reconhecer o parâmetro simbólico de callbacks inline que recebem o módulo de processo, incluindo desestruturação. A análise de scripts distingue os executáveis dos argumentos nos segmentos de comandos, preservando o reconhecimento de `npx` e `npm exec` literais.

**Verificação.** A nova rodada emitiu G5 para quatro formas de callback e G10 para dois argumentos confundidos com dependências usadas. Controles com acesso a `pid`, promessas alheias ao módulo de processo e comandos efetivamente utilizados continuaram válidos. Depois da remoção dos casos, os 12 gates passaram.

**Commit:** `be7c6fbdf89f8c913d4e531c8a6a75f944256b95` (`harness/gate-source.mjs`).
