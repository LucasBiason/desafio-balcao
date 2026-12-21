# Plano de implementação — F01 — Harness local do Balcão

## Dependências

Partir da revisão `e515681` com Git, Node.js LTS compatível com os manifests e Docker com Compose. Observar o fluxo original do README antes de modificar a base. Manter uma cópia independente para a caixa-preta. Os passos abaixo seguem a ordem de dependência do [contrato](contract.md).

## Passos de implementação

### SI01.1 — Ambiente isolado

- Tipo: infraestrutura
- Depende de: entradas existentes da API, worker, web e migrations.
- Ações: criar os comandos de subida e parada, separar recursos por worktree, alinhar origem e destino HTTP e tornar a seed idempotente.
- Testes: repetir a subida, operar ambos os fronts e encerrar B mantendo A saudável. A caixa-preta em ambas fornece a referência de comportamento para SI01.2.
- Critérios: F01-AC01, F01-AC02, F01-AC03, F01-AC04, F01-AC05, F01-SEC01.

### SI01.2 — Gates e refatoração

- Tipo: comportamento
- Depende de: SI01.1 e do comportamento observado na base.
- Ações: implementar G1–G12 e a agregação de falhas antes de corrigir o legado. Separar as camadas, centralizar configuração, remover código morto e ativar o hook pela subida.
- Testes: rodar os gates, o kit, os dois exemplos próprios e as tentativas de commit em clone descartável. Repetir a caixa-preta após a refatoração. O resultado da branch antecipa a checagem final de AC06.
- Critérios: F01-AC05, F01-AC06, F01-AC07, F01-AC08, F01-AC09, F01-AC10, F01-AC11, F01-AC17.

### SI01.3 — Instruções e incidentes verificáveis

- Tipo: comportamento
- Depende de: SI01.2, comandos estáveis e commits preventivos existentes.
- Ações: consolidar o índice na raiz, apontar o guia alternativo para ele, revisar README e vincular incidentes reais às mudanças que evitam recorrência.
- Testes: conferir limite de linhas, repetir cada comando, resolver caminhos e comparar cada incidente com o diff do commit. Manter AC15 aberto se faltarem casos comprovados.
- Critérios: F01-AC12, F01-AC13, F01-AC14, F01-AC15, F01-AC16.

### SI01.4 — Homologação independente

- Tipo: comportamento
- Depende de: SI01.3 e de uma revisão identificável em clone limpo.
- Ações: reproduzir os 11 passos do avaliador na ordem do enunciado. Separar resultados da candidata, da versão integrada e do aceite humano.
- Testes: aplicar todos os itens P0D em duas cópias sem configuração anterior, verificar a estrutura e encerrar as cópias. Confirmar AC06 em `main` somente após integração autorizada.
- Critérios: F01-AC01, F01-AC02, F01-AC03, F01-AC04, F01-AC05, F01-AC06, F01-AC07, F01-AC08, F01-AC09, F01-AC10, F01-AC11, F01-AC12, F01-AC13, F01-AC14, F01-AC15, F01-AC16, F01-AC17, F01-SEC01.
