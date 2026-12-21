# Balcão

Central de chamados com triagem em segundo plano. Clientes abrem chamados, atendentes assumem e respondem, e administradores acompanham as estatísticas. O harness permite desenvolver em cópias independentes e verificar as regras de engenharia antes de cada commit.

## Como rodar

Pré-requisitos: Linux ou macOS, Node.js 22 LTS, npm, Git e Docker Compose. A primeira subida utiliza os registries do npm e do Docker.

Na raiz de um clone limpo:

```sh
./project up
./project gates
./project down
```

A subida instala as dependências pelo lockfile, gera o cliente Prisma, migra e inicializa o banco, ativa o hook Git e inicia a API, o worker e o front. Abra o endereço **Front** exibido. A saída inclui **API**, **Front**, **Banco**, **Anexos**, **Rede** e a identificação da cópia. A triagem fake funciona sem chave de IA.

A subida pode ser repetida com a aplicação em execução. A descida encerra apenas os processos e as redes da cópia atual e preserva seu volume PostgreSQL e seus anexos. Para validar duas worktrees, mantenha a primeira em execução e rode:

```sh
git worktree add ../copia-b
cd ../copia-b
./project up
```

As duas subidas exibem endereços e recursos diferentes. Cada front usa a própria API. Rode `./project down` na raiz de cada cópia quando terminar.

## Contas da seed

| Papel | E-mail | Senha de demonstração |
| --- | --- | --- |
| Administrador | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

Após `./project up`, execute `./project gates`. O comando reúne os diagnósticos de todas as verificações e retorna código diferente de zero quando existe uma violação. Cada linha identifica regra, arquivo e detalhe. Dependências sem uso incluem o nome do pacote.

| ID | Regra | Ferramenta |
| --- | --- | --- |
| G1 | API e web sem erros de tipo | Compilador TypeScript |
| G2 | Variáveis e imports sem uso, `any` explícito e supressões | Compilador TypeScript e análise da árvore sintática |
| G3 | Testes unitários da API | Vitest |
| G4 | HTTP sem import de Prisma ou repositórios | Resolução de módulos do TypeScript |
| G5 | Leitura de ambiente restrita a `config/` | Análise da árvore sintática |
| G6 | Serviços sem import de HTTP, Express ou Multer, inclusive tipos | Resolução de módulos do TypeScript |
| G7 | OpenAI importado somente em `integrations/` | Resolução de módulos do TypeScript |
| G8 | Front sem import de arquivos da API, inclusive tipos | Resolução de módulos do TypeScript |
| G9 | Ausência de ciclos de importação nas fontes | Grafo de módulos resolvidos |
| G10 | Ausência de arquivos, exports, tipos e dependências sem uso | Knip e inspeção de dependências |
| G11 | Domínio independente de pacotes externos e outras camadas | Resolução de módulos do TypeScript |
| G12 | URLs absolutas de loopback no front restritas à configuração | Análise da árvore sintática |

G11 protege a independência dos tipos de domínio. G12 protege o isolamento das worktrees contra endereços fixos no front. Os [exemplos versionados](harness/gate-examples/README.md) explicam as duas regras. Para reproduzir, em cópia descartável com Git limpo:

```sh
cp harness/gate-examples/G11/api/src/domain/transporte.ts.modelo api/src/domain/transporte.ts
./project gates # deve acusar G11
rm api/src/domain/transporte.ts
cp harness/gate-examples/G12/web/src/endereco-fixo.ts.modelo web/src/endereco-fixo.ts
./project gates # deve acusar G12
rm web/src/endereco-fixo.ts
./project gates # deve passar
```

O kit de mutações testa as regras oficiais em arquivos temporários. Em clone limpo, após a subida:

```sh
bash kit-gates/verificar.sh . './project gates'
```

O hook versionado em `.githooks/pre-commit` roda o mesmo gate sobre os arquivos preparados no índice Git, inclusive em commits parciais. O comando de subida instala o hook automaticamente em cada clone.

## Testes do contrato HTTP

Os unitários podem ser executados com `npm --prefix api test` após a subida. A suíte `blackbox/` da base valida a API e o worker em execução. Use a cópia oficial para confirmar compatibilidade independentemente de alterações no fork:

```sh
git clone https://github.com/devfullcycle/mba-ia-desafio-harness-legado.git base-oficial
cd base-oficial
git checkout e515681c6173ac8e22b46f5ca3cadf052adc2c71
cd blackbox
npm ci
API_URL=http://127.0.0.1:49152 npm test
```

A porta `49152` é ilustrativa. Substitua a URL pelo endereço **API** exibido na subida de cada cópia. Repita contra a segunda instância.

## Decisões

- **Ambientes:** uma identidade derivada do caminho real da worktree seleciona seu projeto Compose, volume PostgreSQL, credenciais locais e diretório de anexos. Portas de loopback livres são atribuídas pelo Docker. A rede dedicada recebe um bloco automático ou um bloco `/28` quando o pool do daemon estiver esgotado, com reserva e remoção restritas à própria cópia. O worker é independente da API e consome exclusivamente o banco da cópia.
- **Seed:** o bootstrap gera o cliente Prisma antes da migração e da seed. Contas são preservadas por endereço de e-mail e chamados iniciais por identidade estável. Uma transação serializa a inicialização.
- **Camadas:** a composição das dependências ocorre na entrada da API. O transporte HTTP adapta os resultados dos serviços de domínio, e os repositórios encapsulam o Prisma. Configuração e integração de IA têm fronteiras próprias. Os testes existentes e o contrato HTTP orientaram a refatoração.
- **Front:** o proxy do Vite encaminha `/api` ao backend da própria instância. As telas recebem os mesmos dados do contrato original.
- **Git:** controles de tipo, lint, testes, dependências e arquitetura são executados no conteúdo a ser commitado. O kit e os casos adicionais demonstram que um gate não depende do nome de uma fixture.
- **Documentação:** o [AGENTS.md](AGENTS.md) reúne comandos, contas, regras e mapa dos detalhes. Os guias de clientes apontam para a mesma entrada.

### Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| `api/` | API Express, Prisma, regras de negócio, worker e testes unitários |
| `web/` | Interface React e Vite |
| `infra/` | Compose da instância |
| `harness/` | Comandos de ambiente, regras e exemplos de violações |
| `kit-gates/` e `blackbox/` | Contratos e verificações preservados da base |
| [PRD](docs/prd/index.md) | Escopo do harness e critérios |
| [Arquitetura](docs/design/architecture.md) | Diagramas de isolamento, fluxo do agente de desenvolvimento e triagem existente |
| [Spec](docs/specs/F01-harness/spec.md) · [Plano](docs/specs/F01-harness/plan.md) · [Contrato](docs/specs/F01-harness/contract.md) | Engenharia e validação |

## Incidentes

O [registro de incidentes](docs/incidentes.md) descreve os erros observados durante a preparação, a medida preventiva e o commit que a introduziu.
