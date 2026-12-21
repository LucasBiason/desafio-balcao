# Balcão — instruções de engenharia

Central de chamados em manutenção. Preserve o contrato HTTP e o comportamento da interface. O escopo é o ambiente e o harness de desenvolvimento.

## Comandos na raiz

- `./project up` — instala dependências, migra e inicializa a seed, ativa o hook e inicia a cópia. Use o endereço **Front** exibido.
- `./project gates` — verifica G1–G12. Corrija cada diagnóstico antes de commitar.
- `./project down` — encerra a cópia atual e mantém seu banco e anexos.
- `npm --prefix api test` — testes unitários após a primeira subida.
- `bash kit-gates/verificar.sh . './project gates'` — execute em clone descartável e Git limpo, após `up`.

Linux ou macOS, Node.js 22 LTS, Git e Docker Compose. A triagem é simulada por padrão. Para outra instância, crie uma worktree e repita a subida. O harness reserva uma rede dedicada mesmo quando o pool automático está esgotado.

## Contas de demonstração

| Papel | E-mail | Senha |
| --- | --- | --- |
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada

- `api/src/http/` adapta HTTP e delega aos serviços. Prisma e persistência ficam fora dessa camada.
- `api/src/services/` aplica regras de domínio sem importar Express, Multer ou HTTP, inclusive tipos.
- `api/src/config/` e `web/src/config/` concentram leituras de ambiente. `api/src/integrations/` encapsula o cliente OpenAI.
- `api/src/domain/` contém tipos e regras independentes de infraestrutura. O front preserva integração pela API da própria cópia.
- Mantenha `api/src/main.ts`, `api/src/jobs/triage-worker.ts`, `web/src/main.tsx` e as demais entradas da base. O worker tem processo separado.
- O hook verifica o índice Git. Não contorne um gate nem inclua credenciais reais, caches ou arquivos locais em commits.

## Detalhes

- [README](README.md) — comandos, contrato, gates, exemplos e decisões.
- [PRD](docs/prd/index.md) e [especificação](docs/specs/F01-harness/spec.md) — escopo e regras.
- [Arquitetura](docs/design/architecture.md) — isolamento, ciclo do agente e triagem.
- [Contrato](docs/specs/F01-harness/contract.md) — critérios verificáveis.
- [Infraestrutura](infra/compose.yaml) e [harness](harness/) — ambiente e ferramentas.
- [Incidentes](docs/incidentes.md) — falhas observadas, prevenção e commits.
