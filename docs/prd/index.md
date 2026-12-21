# PRD — Balcão

## 1. Sumário executivo

O harness permite que desenvolvedores e agentes executem e verifiquem a central de chamados em cópias independentes. A proposta segue o [enunciado](../../ENUNCIADO.md) e preserva a experiência dos clientes, atendentes e administradores.

## 2. Problema e oportunidade

Na base `e515681`, o README distribui a inicialização por três terminais. A origem em `api/src/http/app.ts` e o destino em `web/src/api/client.ts` pressupõem portas fixas. Uma segunda cópia pode falhar ou atingir a primeira. Automatizar a configuração e testar os limites de cada camada reduz esse risco. Não há medição inicial de tempo economizado.

## 3. Público-alvo

Quem desenvolve precisa iniciar, alterar e encerrar sua cópia sem interferir nas demais. Quem revisa precisa repetir a validação a partir do Git e localizar cada desvio pelo arquivo.

## 4. Objetivos e métricas de sucesso

| Objetivo | Métrica e método | Linha de base, alvo ou decisão pendente |
| --- | --- | --- |
| Isolar o trabalho | Abrir chamados em duas cópias e conferir triagem, anexos e parada | Duas cópias independentes e triagem do caso de fatura em até 15 s |
| Detectar regressões | Plantar violações e comparar diagnóstico e saída do comando | Todas as dez invariantes e pelo menos duas regras próprias |
| Preservar o produto | Rodar a suíte externa da base contra cada API | Duas execuções sem falha |

Os alvos vêm do enunciado. Como há uma única funcionalidade, os critérios de isolamento e compatibilidade ficam na própria F01.

## 5. Histórias de usuário

- [F01](functional/F01-harness.md) — Como desenvolvedor, quero testar uma alteração em paralelo e receber diagnósticos completos antes de gravar um commit.

## 6. Funcionalidades

| ID | Funcionalidade | Domínio | Onda | Prioridade | Cerimônia | Arquivo |
| --- | --- | --- | --- | --- | --- | --- |
| F01 | Ambiente isolado e verificações locais | Engenharia | 1 | 1 | full | [F01](functional/F01-harness.md) |

## 7. Fora do escopo

O enunciado exclui novas funções, mudanças visuais ou de contrato, troca de stack, CI, deploy e concorrência de workers no mesmo banco. Os testes de integração existentes permanecem disponíveis. A avaliação usa IA simulada e dispensa chaves externas.

## 8. Grafo de dependências

| ID | Dependências | Onda |
| --- | --- | --- |
| F01 | Nenhuma | 1 |

### Fundação

A API, o worker, o front e o esquema Prisma já existem. A F01 reúne a preparação do ambiente e os controles que dependem dessa base.

### Ondas de execução

- Onda 1 — F01 começa pelo ambiente, instala os gates, revisa a documentação e termina com a verificação em clone limpo.

### Legenda de prioridades

Prioridade 1 indica requisito obrigatório para o aceite.

### Diagrama

```mermaid
flowchart TD
    F01["Harness local do Balcão"]
```

## 9. Critérios de aceite

- [F01](functional/F01-harness.md#critérios-de-aceite) — AC01 a AC05 cobrem o ambiente, AC06 a AC11 cobrem os controles e AC12 a AC17 cobrem a documentação, os incidentes e a estrutura.

### Integração entre funcionalidades

Não há outra funcionalidade planejada. O [contrato de verificação](../specs/F01-harness/contract.md) exercita a integração entre front, API, worker e banco nas duas cópias.
