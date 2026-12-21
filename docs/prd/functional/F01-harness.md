# F01 — Harness local do Balcão

Domínio: Engenharia | Onda: 1 | Prioridade: 1

Conforms to: none

## Descrição

Quem modifica o Balcão precisa repetir a inicialização, trabalhar em paralelo e provar que o comportamento HTTP permanece intacto. A numeração abaixo segue a ordem dos [critérios de aceite](../../../ENUNCIADO.md#critérios-de-aceite).

## Capacidades

O harness prepara e encerra cada cópia, agrupa verificações, bloqueia commits inválidos e orienta a recuperação de falhas.

- Depende de: nenhuma funcionalidade nova. A base fornece o sistema de chamados, os testes e o kit de violações.
- Fornece: endereços e recursos por cópia, diagnósticos por regra e instruções reproduzíveis para revisão.

## Comportamento esperado

- **Dado** um clone novo sem configuração local
- **Quando** o desenvolvedor inicia o sistema duas vezes
- **Então** as mesmas contas entram e apenas um worker atende essa cópia.

- **Dado** que duas cópias atendem em paralelo
- **Quando** o cliente anexa um arquivo na primeira e o desenvolvedor encerra a segunda
- **Então** o anexo fica só na primeira, que continua a responder.

- **Dado** código com erro de tipo e variável sem uso
- **Quando** o agente executa os gates e tenta gravar o commit
- **Então** o relatório identifica ambos os desvios e o hook impede o commit.

## Critérios de aceite

| ID | Condição | Resultado esperado | Como verificar |
| --- | --- | --- | --- |
| F01-AC01 | Iniciar um clone limpo com um comando | API, worker e front disponíveis, banco migrado e seed carregada | Conferir URLs, banco, pasta de anexos e login |
| F01-AC02 | Repetir a subida sem parar | Seed sem duplicação e contas válidas | Entrar com os três papéis e comparar registros |
| F01-AC03 | Operar duas worktrees | Portas, banco, arquivos, front e triagem independentes | Abrir chamados em ambas e anexar um texto na primeira |
| F01-AC04 | Encerrar uma cópia | Apenas seus recursos param | Consultar a outra e reiniciar a cópia encerrada |
| F01-AC05 | Rodar a caixa-preta da base sem chave | Ambas as APIs passam integralmente | Comparar as duas saídas da suíte externa |
| F01-AC06 | Executar gates em `main` limpa | Comando termina com sucesso | Conferir revisão e código de saída zero |
| F01-AC07 | Plantar violações de G1 a G10 | Falha com regra e arquivo por linha, incluindo nome da dependência sem uso | Usar kit e variantes inéditas |
| F01-AC08 | Introduzir falhas simultâneas | Todas as verificações rodam antes da saída | Conferir falha inicial e final no mesmo relatório |
| F01-AC09 | Inspecionar fontes e configuração | Sem supressões nem exclusões alheias à definição das regras | Buscar marcadores e revisar a cobertura das ferramentas |
| F01-AC10 | Aplicar exemplos de G11 e G12 | Cada exemplo versionado viola a regra própria motivada | Aplicar e desfazer cada caso separadamente |
| F01-AC11 | Tentar commits inválidos após a primeira subida | Hook automático bloqueia tipo incorreto e variável sem uso | Testar os casos isolados e ler a configuração |
| F01-AC12 | Consultar `AGENTS.md` na raiz | Até 60 linhas com comandos, contas, camadas e índice | Contar linhas e conferir conteúdo |
| F01-AC13 | Abrir `CLAUDE.md` | Remete ao índice único | Seguir referência a `AGENTS.md` |
| F01-AC14 | Seguir o índice | Todos os comandos funcionam e os caminhos existem | Executar e resolver cada referência |
| F01-AC15 | Revisar incidentes | Pelo menos três erros reais com causa observada, prevenção e commit correspondente | Conferir a mudança do harness em cada hash |
| F01-AC16 | Seguir README | Há instruções, contas, gates e ferramentas, exemplos, decisões e link de incidentes | Comparar as seções com o entregável |
| F01-AC17 | Comparar estrutura com a base | Entradas, pastas fixas e padrão de testes preservados | Listar caminhos e localizar os testes unitários |

## Segurança

| ID | Dimensão | Critério | Como verificar |
| --- | --- | --- | --- |
| F01-SEC01 | Isolamento de dados de AC03 | O cliente da segunda cópia não vê o chamado nem recebe o anexo da primeira | Conferir listas e diretórios distintos com o mesmo perfil |

## Fora do escopo

O harness preserva autenticação, permissões, respostas e contas existentes. Não cria rotas, papéis ou políticas de acesso.

## Tratamento de erros

| Falha | Resultado observável | Estado e recuperação |
| --- | --- | --- |
| Recurso indisponível na subida | Comando indica a falha e não anuncia sucesso | Preservar as demais cópias e repetir após corrigir o recurso |
| Violação nas fontes | Saída diferente de zero com identificação do desvio | Corrigir a origem e repetir todos os gates |
| Evidência incompleta | Critério continua em aberto | Repetir a verificação na revisão candidata e identificar a revisão final |
