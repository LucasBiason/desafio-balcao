# Balcão

Central de chamados com triagem em segundo plano. Clientes abrem chamados, atendentes assumem e respondem, e administradores acompanham as estatísticas.

## Como rodar

Use Linux ou macOS com Node.js 22 LTS, npm, Git e Docker Compose. Na raiz do clone, execute:

```sh
./project up
```

A subida instala as dependências pelo lockfile, gera o cliente Prisma, migra e inicializa o banco, e inicia a API, o worker e o front. Abra o endereço **Front** exibido. A saída também identifica a API, o banco e a pasta de anexos desta cópia. O modo de triagem fake dispensa uma chave de IA.

O comando pode ser repetido sem derrubar a aplicação. Cada worktree possui projeto Compose, portas de loopback, banco, anexos e worker próprios.

Para encerrar apenas a instância atual:

```sh
./project down
```

A descida preserva o volume do banco e os anexos para a próxima subida.

## Contas da seed

| Papel | E-mail | Senha de demonstração |
| --- | --- | --- |
| Administrador | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Testes

Após subir o ambiente, execute os unitários da API:

```sh
npm --prefix api test
```

A suíte `blackbox/` verifica a API a partir do endereço informado pela subida. Em uma cópia de verificação, instale as dependências com `npm ci` e execute `API_URL=<endereço da API> npm test`, substituindo o placeholder pelo valor real da linha **API**.
