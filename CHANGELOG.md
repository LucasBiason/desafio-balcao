# Changelog

## Unreleased

### Added

- Comandos `project up`, `project down` e `project gates` para desenvolvimento local isolado.
- Gates G1–G12, exemplos de violações e hook de pre-commit sobre o índice Git.
- Instruções para agentes, especificação verificável e registro de incidentes.
- Diagramas de arquitetura do harness, isolamento de worktrees e fluxo da triagem existente.

### Changed

- Inicialização idempotente, infraestrutura Compose isolada e alocação de rede por worktree com fallback para o pool esgotado.
- Refatoração de fronteiras HTTP, serviços, persistência, configuração e integração, preservando o contrato existente.
- Front que utiliza o proxy da própria cópia e dependências sem uso removidas.
