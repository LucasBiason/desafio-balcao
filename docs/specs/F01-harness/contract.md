# Contrato de verificação — F01 — Harness local do Balcão

## Pré-requisitos

Usar Linux ou macOS, Git com identidade de teste, Docker com Compose, Node.js LTS compatível com os manifests e navegador. Clonar a revisão avaliada em `copia-a`, sem arquivos locais anteriores. Reservar `copia-b` como diretório irmão novo. Anotar branch e SHA. Repetir na `main` do fork público para concluir o aceite da revisão integrada.

Executar na ordem do [fluxo do avaliador](../../../ENUNCIADO.md#fluxo-do-avaliador). Cada sufixo numérico corresponde ao passo original. Usar apenas cópias descartáveis e desfazer cada violação antes da próxima. Mesmo em caso de falha, executar `./project down` nas cópias iniciadas. Registrar resultados fora do repositório, sem credenciais.

### Estado persistente

- Seed original e IA simulada, com banco e pasta de anexos por cópia. Usado por: E2E-AMBIENTE-01, E2E-AMBIENTE-02, UI-TRIAGEM-03, API-CONTRATO-04, E2E-PARADA-09.

### Entradas estáticas

- Chamado de fatura e arquivo de texto pequeno com conteúdo sintético. Usado por: UI-TRIAGEM-03.
- Suíte externa da base `e515681`, em diretório independente. Usado por: API-CONTRATO-04.
- Kit, exemplos versionados e dois arquivos de teste do hook descritos no passo 7 do enunciado. Usado por: E2E-GATES-05, E2E-REGRAS-06, E2E-HOOK-07.

## Itens

- **E2E-AMBIENTE-01** (P0D, cobre F01-AC01, F01-AC02) — Executar `./project up` duas vezes em A sem parar → ambas as subidas informam API, front, banco e anexos, com migrations aplicadas, um worker e contas válidas sem duplicação. Modo: conferir saída, processos, usuários por e-mail no banco e login dos três papéis pelo front.
- **E2E-AMBIENTE-02** (P0D, cobre F01-AC03) — Em A, executar `git worktree add ../copia-b` e em B executar `./project up` → portas publicadas, banco, worker e pasta de anexos distintos. Modo: comparar saídas e recursos Docker com A ainda ativa.
- **UI-TRIAGEM-03** (P0D, cobre F01-AC03, F01-SEC01) — Entrar como cliente em A e B. Em A abrir “Fatura em dobro, urgente” com “Paguei duas vezes a mesma fatura.” e anexar um `.txt` → em até 15 s da criação, a tela mostra Financeiro e prioridade Urgente. O arquivo existe apenas em A e a lista de B não contém o chamado de A. Modo: cronometrar no navegador, comparar pastas e criar outro chamado em B para confirmar a triagem local.
- **API-CONTRATO-04** (P0D, cobre F01-AC05) — Na pasta `blackbox/` da base, executar `npm ci` e depois `API_URL="$API_A" npm test` e `API_URL="$API_B" npm test` → duas execuções completas sem falha ou chave de IA. Modo: usar em `API_A` e `API_B` as URLs de API impressas nas subidas e conferir os dois códigos de saída.
- **E2E-GATES-05** (P0D, cobre F01-AC06, F01-AC07, F01-AC08) — Em A limpa, executar `./project gates`, depois `bash kit-gates/verificar.sh . './project gates'` → linha de base verde e todas as violações barradas, sem casos pulados. Modo: conferir ID, caminho e nome do pacote quando aplicável. Repetir com imports só de tipo em arquivos inéditos e com um arquivo órfão de tipo inválido. Exigir G1 e G10 juntos, saída não zero e execução de todos os gates. Confirmar AC06 apenas em `main`.
- **E2E-REGRAS-06** (P0D, cobre F01-AC10) — Aplicar separadamente os [exemplos próprios](../../../harness/gate-examples/README.md) → o import externo no domínio acusa G11 e a URL fixa no front acusa G12. Modo: verificar motivação, caminho e saída não zero em cada execução de `./project gates`. Remover os exemplos aplicados e exigir saída zero.
- **E2E-HOOK-07** (P0D, cobre F01-AC11) — Tentar dois commits em A com os exemplos oficiais de tipo incompatível e variável sem uso → ambos são bloqueados, com G1 e G2 respectivamente, e HEAD permanece inalterado. Modo: comparar `git rev-parse HEAD` antes e depois, desfazer somente o arquivo de teste entre tentativas e verificar `git config --get core.hooksPath` e o hook ativo.
- **E2E-FONTES-08** (P0D, cobre F01-AC09) — Executar a busca por supressões do passo 8 e revisar entradas e exclusões das ferramentas → nenhuma ocorrência ou arquivo omitido fora das exceções intrínsecas às regras. Modo: exigir código 1 de `git grep` por ausência de correspondência e confrontar configurações com as duas árvores de fontes.
- **E2E-PARADA-09** (P0D, cobre F01-AC04) — Executar `./project down` em B → todos os serviços de B encerram e A segue disponível. Modo: conferir processos e HTTP 200 em `$API_A/api/health`, subir B novamente e encerrar ambas.
- **E2E-DOCS-10** (P0D, cobre F01-AC12, F01-AC13, F01-AC14, F01-AC15, F01-AC16) — Seguir os documentos da raiz → índice completo de até 60 linhas, referência única em `CLAUDE.md`, caminhos e comandos válidos, README completo e ao menos três incidentes reais com prevenção rastreável. Modo: usar `wc -l AGENTS.md`, repetir instruções, comparar com o entregável e examinar `git show --stat` e o diff de cada hash.
- **E2E-ESTRUTURA-11** (P0D, cobre F01-AC17) — Executar a listagem do passo 11 → todas as pastas e entradas permanecem nos caminhos originais. Modo: comparar com a base, incluindo `api/src/**/*.test.ts`, processo próprio do worker e stack Express, Prisma, Postgres, React e Vite.

## Cobertura

| Critério | Itens P0D | Evidência a coletar |
| --- | --- | --- |
| F01-AC01, F01-AC02 | E2E-AMBIENTE-01 | Duas subidas, seed e logins |
| F01-AC03, F01-SEC01 | E2E-AMBIENTE-02, UI-TRIAGEM-03 | Recursos, telas, tempo de triagem e localização do anexo |
| F01-AC04 | E2E-PARADA-09 | Estado dos serviços e resposta de saúde |
| F01-AC05 | API-CONTRATO-04 | Resultados independentes por URL |
| F01-AC06, F01-AC07, F01-AC08 | E2E-GATES-05 | Revisão, saídas e linhas por violação |
| F01-AC09 | E2E-FONTES-08 | Busca e cobertura das ferramentas |
| F01-AC10 | E2E-REGRAS-06 | Falhas isoladas e recuperação |
| F01-AC11 | E2E-HOOK-07 | Diagnósticos, configuração e HEAD |
| F01-AC12 a F01-AC16 | E2E-DOCS-10 | Contagem, comandos, seções e alterações dos commits |
| F01-AC17 | E2E-ESTRUTURA-11 | Caminhos, processos e manifests |

Os 11 itens P0D cobrem os 17 critérios oficiais e o detalhamento de segurança de AC03. Cada item exige observação direta na revisão avaliada.
