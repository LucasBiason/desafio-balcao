# Arquitetura — Harness do Balcão

> Estado — descrição da implementação em revisão técnica.
> Escopo — F01, ambiente de desenvolvimento isolado e verificação do comportamento legado.
> Fontes — [Enunciado](../../ENUNCIADO.md), [PRD](../prd/index.md), [spec F01](../specs/F01-harness/spec.md), [contrato](../specs/F01-harness/contract.md) e código referenciado.

## 1. Objetivo e limites

O harness fornece aos agentes de desenvolvimento uma interface única para preparar uma cópia do Balcão, trabalhar em paralelo, diagnosticar desvios e validar alterações antes de registrar um commit. As regras G1–G12 são verificações executáveis. A suíte caixa-preta da base verifica a compatibilidade HTTP após a refatoração.

O Balcão mantém a central de chamados existente. Clientes abrem chamados, atendentes assumem e respondem, administradores consultam estatísticas e o worker classifica chamados em segundo plano. O [PRD](../prd/functional/F01-harness.md) define o escopo da entrega e os critérios de aceitação.

## 2. Arquitetura geral

### Contexto do sistema (C1)

O desenvolvedor ou agente usa o harness pela linha de comando e recebe diagnósticos. Os usuários do Balcão acessam suas páginas no navegador. Os registries de pacotes e imagens fornecem dependências durante a preparação. A integração OpenAI pertence ao modo alternativo já previsto pelo legado; a inicialização do harness define o modo fake.

```mermaid
flowchart LR
    DEV["Desenvolvedor / agente de código"]
    USERS["Cliente, atendente e administrador"]
    REGS["Registries npm e de imagens Docker"]
    AI["OpenAI — integração opcional do legado"]
    subgraph SYS["Sistema"]
        BAL["Balcão e harness de desenvolvimento"]
    end
    DEV -->|"Prepara cópia, altera e verifica"| BAL
    USERS -->|"Abrem, atendem e acompanham chamados"| BAL
    BAL -->|"Obtém dependências na preparação"| REGS
    BAL -.->|"Classifica e sugere respostas no modo openai"| AI
```

### Aplicações e armazenamentos (C2)

O Balcão contém a interface React/Vite, a API Express, o worker Node.js, o banco PostgreSQL e o armazenamento de anexos. A API e o worker usam Prisma para acessar a própria base. O navegador carrega a interface e usa o proxy de desenvolvimento do Vite para alcançar a API. O worker executa o classificador fake no próprio processo. A CLI do harness usa o Docker Compose para administrar o ambiente local.

```mermaid
flowchart LR
    DEV["Desenvolvedor / agente"]
    U["Navegador dos usuários"]
    D["Docker Engine local"]
    EXT["OpenAI"]
    subgraph BAL["Balcão"]
        H["Harness CLI — Node.js e shell"]
        UI["Front React / Vite"]
        API["API Express / Node.js"]
        W["Worker de triagem / Node.js"]
        DB[("PostgreSQL / Prisma")]
        AN[("Diretório de anexos")]
    end
    DEV -->|"Executa project / CLI"| H
    H -->|"Orquestra / Docker Compose"| D
    U -->|"Navega e chama / HTTP"| UI
    UI -->|"Proxy / HTTP"| API
    API -->|"Persiste / PostgreSQL"| DB
    W -->|"Busca e atualiza triagem / PostgreSQL"| DB
    API -->|"Grava e lê / sistema de arquivos"| AN
    API -.->|"Sugestões opcionais / HTTPS"| EXT
    W -.->|"Classificação opcional / HTTPS"| EXT
```

Fontes: [infraestrutura Compose](../../infra/compose.yaml), [entrada da API](../../api/src/main.ts), [proxy Vite](../../web/vite.config.ts), [worker](../../api/src/jobs/triage-worker.ts) e [integração de triagem](../../api/src/integrations/ai-client.ts).

### Implantação em duas worktrees

O caminho real da worktree é a origem da identidade de cada ambiente. O harness deriva o nome do projeto Compose, a rede, a identificação do volume PostgreSQL e a pasta de anexos. As portas internas permanecem 5173, 4000 e 5432. Cada publicação recebe uma porta livre restrita a `127.0.0.1`. O Compose resolve os nomes internos `api` e `db` dentro da rede da respectiva cópia.

```mermaid
flowchart TB
    A["Worktree A — ./project up"] --> HA["Identidade derivada do caminho A"]
    B["Worktree B — ./project up"] --> HB["Identidade derivada do caminho B"]
    subgraph NA["Projeto e rede dedicados A"]
        WA["Web A — porta publicada A"] -->|"HTTP interno"| AA["API A — porta publicada A"]
        AA -->|"Prisma"| DBa[("Postgres A — volume A")]
        WOa["Worker A"] -->|"Prisma"| DBa
        AA -->|"Bind mount"| FA[("Anexos A")]
    end
    subgraph NB["Projeto e rede dedicados B"]
        WB["Web B — porta publicada B"] -->|"HTTP interno"| AB["API B — porta publicada B"]
        AB -->|"Prisma"| DBb[("Postgres B — volume B")]
        WOb["Worker B"] -->|"Prisma"| DBb
        AB -->|"Bind mount"| FB[("Anexos B")]
    end
    HA -->|"Cria / reutiliza"| NA
    HB -->|"Cria / reutiliza"| NB
```

Cada cópia tem credenciais locais de banco e assinatura JWT próprias. O comando `./project down` seleciona os recursos pelo projeto e pela identidade da rede, preservando os volumes e anexos para a próxima inicialização. O [módulo de ambiente](../../harness/local-env.mjs) implementa a resolução de identidade, a reserva de rede e o controle de operações concorrentes na mesma worktree.

## 3. Componentes e responsabilidades

| Componente | Responsabilidade | Fronteira e dependências | Fonte |
| --- | --- | --- | --- |
| Entrada do agente | Apresentar comandos, contas da seed, regras de camada e referências | Índice único para as instruções de engenharia | [AGENTS.md](../../AGENTS.md) |
| CLI | Encaminhar `up`, `down` e `gates` | Scripts Node locais | [project](../../project) |
| Ambiente | Identificar a cópia, instalar dependências pelo lockfile, reservar rede e serializar operações | Git, npm, sistema de arquivos e Docker local | [local-env.mjs](../../harness/local-env.mjs) |
| Subida | Preparar banco, migration, seed, API, worker, web e hook, verificar saúde e informar endereços | Docker Compose e Node.js | [up.mjs](../../harness/up.mjs) |
| Descida | Encerrar a instância e liberar sua rede | Recursos do projeto Compose atual | [down.mjs](../../harness/down.mjs) |
| Orquestrador de gates | Executar análises e reunir diagnósticos, definir código de saída | TypeScript, Vitest e Knip | [gates.mjs](../../harness/gates.mjs) |
| Análise estrutural | Resolver imports, verificar AST e grafo de dependências | Projetos TypeScript API e web | [gate-source.mjs](../../harness/gate-source.mjs) |
| Hook Git | Verificar os arquivos preparados para commit | Snapshot temporário do índice e dependências da worktree | [pre-commit](../../.githooks/pre-commit) |
| Aplicação web | Páginas de chamados e operações existentes | React, Vite e cliente HTTP | [web/src/main.tsx](../../web/src/main.tsx) |
| API e serviços | Adaptar HTTP, autenticar, validar e executar as regras de chamados | Express, serviços, repositórios e configuração | [api/src/main.ts](../../api/src/main.ts) |
| Worker | Consultar chamados pendentes e persistir classificação | Prisma e integração de IA | [triage-worker.ts](../../api/src/jobs/triage-worker.ts) |
| Persistência | Dados de usuários e chamados, metadados e arquivos dos anexos | PostgreSQL, Prisma e diretório da cópia | [schema](../../api/prisma/schema.prisma), [anexos](../../api/src/services/attachment-service.ts) |

## 4. Fluxos de requisições e dados

### Ciclo de trabalho do agente de desenvolvimento

A partir de um clone ou worktree, a subida instala dependências locais, gera o cliente Prisma e instala o hook. O Compose constrói as imagens da cópia, inicia o banco, executa migration e seed e inicia API, worker e web. Após a verificação do ambiente, o agente modifica o código e executa os gates sobre a árvore de trabalho. O hook repete os gates sobre o conteúdo preparado para commit, inclusive em commits parciais.

```mermaid
flowchart TD
    INIT["Clone ou worktree"] --> READ["Ler AGENTS.md"]
    READ --> UP["./project up"]
    UP --> READY{"Preparação e saúde OK?"}
    READY -->|"Não"| REPAIR["Diagnosticar falha do ambiente"]
    REPAIR --> UP
    READY -->|"Sim"| EDIT["Editar código da própria cópia"]
    EDIT --> GT["./project gates"]
    GT --> PASS{"G1–G12 passaram?"}
    PASS -->|"Não"| FIX["Corrigir pelo ID e arquivo do diagnóstico"]
    FIX --> EDIT
    PASS -->|"Sim"| STAGE["git add e git commit"]
    STAGE --> HOOK["Hook extrai snapshot do índice e executa gates"]
    HOOK --> CHECK{"Snapshot passou?"}
    CHECK -->|"Não"| FIX
    CHECK -->|"Sim"| DONE["Commit registrado"]
    DONE --> DOWN["./project down"]
```

Uma falha observada pode originar uma regra ou uma alteração no harness e uma entrada no [registro de incidentes](../incidentes.md). O registro relaciona a ocorrência, a prevenção, a verificação e o commit da correção.

### Verificações executáveis

| Regra | Controle | Implementação |
| --- | --- | --- |
| G1 | Tipos de API e web válidos | Diagnósticos do compilador TypeScript |
| G2 | Variáveis e imports sem uso, `any` explícito e supressões | TypeScript e análise da AST |
| G3 | Testes unitários da API | Vitest, com verificação de arquivos e resultados |
| G4 | HTTP separado de Prisma e repositórios | Resolução de módulos |
| G5 | Ambiente lido na configuração correspondente | Análise da AST |
| G6 | Serviços separados de Express, Multer e HTTP, inclusive tipos | Resolução de módulos |
| G7 | OpenAI restrito à integração da API | Resolução de módulos |
| G8 | Front independente dos módulos da API, inclusive tipos | Resolução de módulos |
| G9 | Grafo de imports sem ciclos | Análise do grafo de módulos |
| G10 | Arquivos, exports, tipos e dependências utilizados | Knip e inspeção complementar |
| G11 | Domínio independente de módulos de outras camadas e pacotes externos | Resolução de módulos |
| G12 | URLs absolutas de loopback em `web/src/` restritas a `web/src/config/` | Análise da AST |

O [README](../../README.md#gates) apresenta ferramentas, comandos e exemplos de G11 e G12. Cada diagnóstico inclui regra e caminho. A saída agrega os resultados das verificações e o código diferente de zero impede o commit.

### Chamado e triagem em segundo plano

O cliente autenticado abre um chamado pela interface. A rota HTTP verifica o token e delega a criação ao serviço. Apenas clientes podem abrir chamados. O serviço valida título e descrição e o repositório cria o registro com triagem pendente. A página de detalhes consulta o chamado e repete a leitura a cada três segundos enquanto estiver em triagem.

O worker executa um ciclo, espera dois segundos por padrão e inicia o próximo. Cada ciclo busca até dez chamados pendentes, em ordem de criação. O classificador fake normaliza o texto e seleciona categoria e prioridade por palavras-chave. Em caso de sucesso, o worker persiste esses campos e o estado `done`. Em caso de falha de classificação, registra `failed`. Atribuir um atendente permanece uma operação explícita da equipe.

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant F as Front / proxy Vite
    participant A as API / serviço
    participant D as Banco da cópia
    participant W as Worker da cópia
    participant I as Classificador fake interno
    C->>F: Abrir chamado
    F->>A: POST /api/tickets
    A->>D: Criar chamado com triageStatus pending
    D-->>A: Chamado criado
    A-->>F: HTTP 201 e chamado
    F->>A: GET /api/tickets/{id}
    A->>D: Consultar chamado
    D-->>A: Estado atual
    A-->>F: Dados do chamado
    W->>D: Buscar até 10 pendentes
    D-->>W: Chamados em ordem de criação
    W->>I: Classificar título e descrição
    alt Classificação bem-sucedida
        I-->>W: Categoria e prioridade
        W->>D: Persistir categoria, prioridade e done
    else Falha de classificação
        I-->>W: Erro
        W->>D: Persistir failed
    end
    loop A cada 3 segundos enquanto pendente
        F->>A: GET /api/tickets/{id}
        A->>D: Consultar estado atualizado
        D-->>A: Dados de triagem
        A-->>F: Estado, categoria e prioridade
    end
    F-->>C: Exibir classificação ou falha
```

Fontes: [rotas](../../api/src/http/routes/tickets.ts), [serviço](../../api/src/services/ticket-service.ts), [página de detalhes](../../web/src/pages/TicketDetailPage.tsx), [worker](../../api/src/jobs/triage-worker.ts) e [classificador](../../api/src/integrations/ai-client.ts).

## 5. Modelo de dados conceitual

O esquema de domínio preservado inclui usuário, chamado, resposta e anexo. Cada chamado tem um cliente e pode ter um atendente responsável. Respostas e anexos pertencem a um chamado e têm um autor ou remetente. O banco guarda os metadados dos anexos e a pasta da cópia guarda os arquivos.

O estado da triagem do chamado pode ser `pending`, `done` ou `failed`. O estado de atendimento é próprio, com `open`, `in_progress` e `resolved`. A [definição Prisma](../../api/prisma/schema.prisma) é a fonte das entidades, cardinalidades e estados preservados. A preocupação arquitetural da F01 é o isolamento da persistência por cópia, mantendo esse modelo.

## 6. Interfaces e integrações

- Git, shell e a CLI `project` são a interface do desenvolvedor. Os comandos e os resultados esperados estão no [contrato F01](../specs/F01-harness/contract.md).
- A interface React utiliza HTTP e envia o token Bearer nas operações autenticadas. O proxy Vite encaminha a API da sua própria cópia.
- API e worker usam Prisma para acessar o banco da cópia. A triagem fake realiza classificação local, sem chave externa.
- A suíte [blackbox](../../blackbox/) da base é o contrato verificável das rotas HTTP. A [spec F01](../specs/F01-harness/spec.md) vincula o comportamento a critérios de aceite e a [kit-gates](../../kit-gates/) verifica as invariantes.

## 7. Escala e disponibilidade

O alvo do ambiente é suportar duas worktrees simultâneas com portas, banco, arquivos e worker próprios. O caso de referência da fatura urgente deve aparecer triado no front em até 15 segundos. Esses alvos constam do [enunciado](../../ENUNCIADO.md). A rede dedicada usa atribuição automática ou reserva de um bloco dedicado quando o pool automático do Docker se esgota. A seed usa identidade estável e transação para suportar sucessivas subidas. O escopo operacional é o desenvolvimento local.

## 8. Segurança e privacidade

As portas publicadas ficam no loopback. Cada cópia usa credenciais de banco e JWT geradas localmente e armazenadas fora da árvore Git, em seu diretório de estado. A API mantém autenticação e autorização por papel e titularidade do chamado. O usuário da outra cópia usa um banco, uma rede e uma pasta de anexos independentes. A seed usa dados demonstrativos. O [critério F01-SEC01](../prd/functional/F01-harness.md#segurança) verifica o isolamento de chamados e anexos.

## 9. Observabilidade e operação

A subida imprime a identidade da cópia, rede, API, front, banco e diretório de anexos. Os healthchecks do Compose e a consulta à saúde da API pelo front verificam a disponibilidade inicial. O worker registra sua inicialização, falhas do ciclo e o resultado de cada triagem. Os gates exibem diagnósticos com ID da regra, caminho e detalhe. O [README](../../README.md) conduz a operação e o [registro de incidentes](../incidentes.md) documenta o aprendizado do harness.

## 10. Decisões, riscos e validação

| Decisão implementada | Origem | Consequência |
| --- | --- | --- |
| Identidade por caminho real, recursos e rede dedicados | [Spec F01](../specs/F01-harness/spec.md) e [ambiente](../../harness/local-env.mjs) | Reutilização da cópia e independência de nomes de branches |
| Seed idempotente e transacional | [Seed](../../api/prisma/seed.ts) | Repetir a subida preserva as contas demonstrativas e dados existentes |
| Gates determinísticos e hook sobre o índice | [Gates](../../harness/gates.mjs), [hook](../../.githooks/pre-commit) | A mesma verificação abrange a edição e o conteúdo a ser commitado |
| Endereço do front derivado da configuração da cópia | [Configuração web](../../web/src/config/env.ts) e [proxy](../../web/vite.config.ts) | Requisições e anexos usam a origem da instância |

As decisões estão detalhadas no README e na spec existente. A documentação atual registra as escolhas implementadas e mantidas no escopo F01.

| Risco | Controle | Como conferir |
| --- | --- | --- |
| Compartilhamento acidental de recursos | Projeto e rede por cópia, portas livres e G12 | F01-AC03, AC04 e SEC01 |
| Alteração quebrar o contrato HTTP | Suíte caixa-preta oficial da base | F01-AC05 |
| Gate aceitar uma violação | Kit oficial e exemplos versionados das regras próprias | F01-AC07 a AC10 |
| Commit incluir código inválido | Hook com snapshot do índice | F01-AC11 |
| Instruções de agentes desatualizadas | Índice único de instruções e verificação do registro de incidentes | F01-AC12 a AC16 |

### Verificação da arquitetura

Os componentes e fluxos acima foram derivados das entradas executáveis, arquivos de configuração, serviços e testes citados. Os resultados de execução são verificados pela matriz de critérios do [contrato F01](../specs/F01-harness/contract.md).

### Vínculos para especificação

[F01 no PRD](../prd/functional/F01-harness.md) · [Especificação](../specs/F01-harness/spec.md) · [Plano](../specs/F01-harness/plan.md) · [Contrato](../specs/F01-harness/contract.md).
