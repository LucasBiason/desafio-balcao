---
spec_template: 1
feature: F01
ceremony: full
prd_source: docs/prd/functional/F01-harness.md
---

# F01 — Harness local do Balcão

## 1. Visão técnica

A [F01](../../prd/functional/F01-harness.md) coordena o ambiente e a verificação do legado. Na revisão `e515681`, a rota de estatísticas acessa Prisma diretamente, o worker lê o ambiente e o front contém uma URL fixa. O [enunciado](../../../ENUNCIADO.md) exige corrigir as causas sem alterar as respostas. A matriz da seção 7 associa AC01–AC17 e SEC01 aos testes.

## 2. Impacto arquitetural

Cada worktree possui seu próprio conjunto de recursos. Este fluxo se repete em cada uma.

```mermaid
flowchart LR
    UI[React e Vite] --> HTTP[Express]
    HTTP --> S[Serviços]
    S --> R[Repositórios]
    R --> DB[(Postgres)]
    W[Worker separado] --> DB
    W --> IA[Triagem simulada]
    S --> A[Anexos da cópia]
```

Uma origem fixa pode enviar chamados à API vizinha. O proxy de desenvolvimento do Vite encaminha `/api` ao serviço da mesma cópia. O banco e o diretório próprios limitam o acesso cruzado, verificado por F01-SEC01. A parada seleciona apenas recursos da própria cópia.

## 3. Decisões técnicas

- **Ambiente.** Usar Node, Git e Docker com Compose. A identidade da worktree separa recursos mesmo quando o nome da branch muda. Portas disponíveis evitam colisões. A segunda subida reaproveita o ambiente e a seed usa o e-mail único para garantir idempotência.
- **Camadas.** Manter transporte e adaptação de erros no HTTP. Encaminhar consultas por serviços e repositórios. Serviços recebem tipos independentes de Express e Multer. A caixa-preta da base protege o comportamento durante a mudança.
- **Diagnóstico.** Agregar a saída das ferramentas antes de calcular o resultado. Resolver imports inclusive de tipo e examinar arquivos novos. G11 impede que detalhes de infraestrutura contaminem tipos de domínio. G12 previne a regressão do endereço fixo observado no cliente web.

## 4. Visão de componentes

| Componente | Responsabilidade e falha observável |
| --- | --- |
| `project`, `infra/compose.yaml`, `api/Dockerfile`, `web/Dockerfile` | Preparar dependências, banco, seed e processos. Uma falha de preparo impede anunciar disponibilidade. |
| `api/src/config/` e `web/src/config/` | Fornecer configuração da cópia à API, ao worker e ao front. Divergências aparecem no login e na triagem. |
| `http/`, `services/` e `repositories/` sob `api/src/` | Adaptar requisição, executar regras e persistir pelo Prisma. Preservar as respostas de erro existentes. |
| `harness/` e hook Git | Examinar fontes e dependências, reunir diagnósticos e bloquear o commit em caso de erro de tipo ou lint no índice. |

## 5. Contratos de interface

Na raiz, `./project up` instala o hook, prepara a cópia e informa URLs da API e do front, banco e pasta de anexos. `./project down` encerra seus processos. `./project gates` retorna zero somente se todas as verificações passarem. Cada violação gera uma linha com regra e caminho relativo, acrescida do pacote quando houver dependência sem uso.

| Regra | Invariante verificável |
| --- | --- |
| G1 | API e web compilam sem erros de tipo. |
| G2 | Lint de ambas sem erros ou avisos, inclusive variáveis e imports sem uso e `any` explícito. |
| G3 | Todos os testes `api/src/**/*.test.ts` passam sem banco. |
| G4 | HTTP não importa `@prisma/client` nem repositórios. |
| G5 | `process.env` em `api/src` e `import.meta.env` em `web/src` ficam restritos ao respectivo `config/`. |
| G6 | Serviços não importam Express, Multer ou HTTP, mesmo como tipos. |
| G7 | Apenas integrações da API importam `openai`. |
| G8 | Web não importa arquivos da API, mesmo como tipos. |
| G9 | Grafos de imports de ambas as árvores sem ciclos. |
| G10 | API e web sem arquivos, exports de valores ou tipos e dependências declaradas sem uso. |
| G11 | O domínio da API não importa pacotes externos nem módulos de outras camadas. |
| G12 | URLs absolutas de loopback em `web/src/` só aparecem em `web/src/config/`. |

O contrato HTTP continua o de `blackbox/tests/` da base. Preservar rotas, validações, campos, corpos, status, códigos, autenticação Bearer e autorização por papel e titularidade. Por exemplo, `GET /api/health` é público e responde 200 com `status` e `db` iguais a `ok`, ou 503 com `db_unavailable`. `GET /api/stats` exige administrador e mantém 401 sem autenticação e 403 sem permissão.

## 6. Modelo de dados

Preservar o esquema Prisma de usuários, chamados, respostas e anexos. Aplicar as migrations existentes e manter as três contas originais. Cada worker consome apenas chamados pendentes da sua base, com os estados finais `done` ou `failed`. Uma falha de preparação deve permitir nova tentativa sem duplicar usuários nem remover dados de outra cópia.

## 7. Estratégia de testes

Usar dados sintéticos, IA simulada e duas cópias descartáveis. A [verificação](contract.md) combina testes unitários, violações controladas, navegador e suíte externa. O resultado da candidata antecede a confirmação na revisão integrada.

| Critério | Teste | Evidência esperada |
| --- | --- | --- |
| F01-AC01 | Iniciar clone sem arquivos locais | Serviços acessíveis e quatro referências impressas |
| F01-AC02 | Repetir subida e autenticar | Três contas sem duplicatas |
| F01-AC03 | Triar em paralelo nos dois fronts | Recursos distintos e fatura urgente em até 15 s |
| F01-AC04 | Parar B e consultar A | A responde durante a parada de B |
| F01-AC05 | Executar caixa-preta externa duas vezes | Ambas as suítes passam sem chave |
| F01-AC06 | Rodar gates em main limpa | Saída zero na revisão integrada |
| F01-AC07 | Aplicar kit e variantes novas | Regra e arquivo corretos para cada falha |
| F01-AC08 | Combinar erros de tipo e arquivo órfão | G1 e G10 na mesma execução |
| F01-AC09 | Buscar supressões e inspecionar configurações | Fontes integralmente verificadas sem atalhos |
| F01-AC10 | Aplicar exemplos próprios separadamente | G11 e G12 falham nos respectivos casos |
| F01-AC11 | Tentar dois commits inválidos | Hook rejeita ambos sem avançar HEAD |
| F01-AC12 | Contar linhas e conferir índice | Conteúdo exigido em até 60 linhas |
| F01-AC13 | Abrir instruções alternativas | Referência ao índice da raiz |
| F01-AC14 | Seguir caminhos e comandos | Referências resolvidas e operações funcionais |
| F01-AC15 | Inspecionar hashes dos incidentes | Três ou mais correções reais rastreáveis |
| F01-AC16 | Comparar README ao entregável | Seções e link completos |
| F01-AC17 | Listar diretórios e entradas | Estrutura original e testes preservados |
| F01-SEC01 | Buscar em B o chamado e o arquivo de A | Nenhum dado de A em B |
