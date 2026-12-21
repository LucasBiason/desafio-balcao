# Exercícios dos gates G11 e G12

Use uma cópia descartável do Balcão com as dependências instaladas. Confirme a linha de base com `./project gates` antes de aplicar um exemplo.

## G11 · domínio sem infraestrutura

O domínio precisa continuar legível e testável por si. Um tipo de Express dentro do domínio cria uma dependência da camada de transporte que desnecessariamente entraria nos serviços.

```sh
cp harness/gate-examples/G11/api/src/domain/transporte.ts.modelo api/src/domain/transporte.ts
./project gates
rm api/src/domain/transporte.ts
```

A saída deve incluir G11 e o arquivo `api/src/domain/transporte.ts`.

## G12 · front sem endereço local escondido

O proxy usa a API da cópia atual. Uma URL de loopback fixa em uma tela ou cliente pode direcionar a operação para a API de outra cópia.

```sh
cp harness/gate-examples/G12/web/src/endereco-fixo.ts.modelo web/src/endereco-fixo.ts
./project gates
rm web/src/endereco-fixo.ts
```

A saída deve incluir G12 e o arquivo `web/src/endereco-fixo.ts`. Verifique novamente a linha de base ao final.
