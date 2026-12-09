# Tabela de Vida Ecológica — UniRV

Aplicação de análise ecológica com **frontend Angular 19**, **API NestJS 10** e **PostgreSQL**. A atividade deve ser demonstrada no navegador com a API e o banco ativos.

## Requisitos

- Node.js 20+ e npm
- PostgreSQL 14+
- Banco `tabela_vida` e usuário `admin` com acesso

Crie o usuário e banco uma única vez no PostgreSQL (substitua pela senha definida na instalação):

```sql
CREATE ROLE admin WITH LOGIN PASSWORD 'sua-senha';
CREATE DATABASE tabela_vida OWNER admin;
```

O backend usa `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` e `PGDATABASE` (também aceita os nomes `DB_*`). Padrões: `127.0.0.1:5432`, usuário `admin`, banco `tabela_vida`. A senha não fica armazenada no repositório.

## Executar no Windows

### Iniciar tudo com um arquivo

Na raiz do projeto, clique com o botao direito em **INICIAR-SISTEMA.cmd** e escolha **Executar como administrador**. Aceite a permissao do Windows. O iniciador usa a pasta em que esta salvo, inicia o servico PostgreSQL, aguarda a API conectar ao banco, inicia o Angular e abre `http://localhost:4200/`.

Os servidores ficam em segundo plano e voce pode fechar a janela do iniciador quando aparecer **Tudo pronto**. Execute o mesmo arquivo depois de reiniciar o computador. Se os servidores ja estiverem saudaveis, eles serao reaproveitados. Os logs ficam em `.runtime/backend.log`, `.runtime/backend.erro.log`, `.runtime/frontend.log` e `.runtime/frontend.erro.log`.

A senha local ja esta configurada nesta maquina em `iniciar-local.cred.xml`, criptografada para o usuario Windows que a salvou. Esse arquivo e os logs ficam fora do Git. Em outro usuario ou computador, sera necessario informar a senha na primeira execucao. Node.js e PostgreSQL devem estar instalados; as dependencias npm serao instaladas automaticamente se a pasta `node_modules` nao existir.

### Iniciar manualmente

Instale as dependências uma vez em dois terminais na pasta do projeto:

```powershell
Set-Location .\backend; npm install
Set-Location ..\tabela-de-vida; npm install
```

Depois, abra dois terminais na raiz e execute:

```powershell
.\start-backend.ps1
```

Informe a senha do PostgreSQL quando solicitada. Em outro terminal:

```powershell
.\start-frontend.ps1
```

Abra `http://localhost:4200`. A API está em `http://localhost:3000/api` e a saúde/conexão com o banco pode ser conferida em `http://localhost:3000/api/health`.

## Executar no Linux/macOS

Defina `PGPASSWORD` no ambiente do terminal e rode `./start-backend.sh`. Em outro terminal, rode `./start-frontend.sh`. Instale as dependências de `backend` e `tabela-de-vida` com `npm install` antes da primeira execução.

## Banco e dados

O backend inicializa o esquema e os dados de referência somente quando a tabela `public.culturas` ainda não existe. O arquivo [`script.sql`](script.sql) contém comandos `DROP TABLE`; **não o execute novamente sobre uma base com dados que deseja preservar**. Na máquina local, informe a senha usada para o usuário PostgreSQL `admin` ao iniciar o backend.

## Entregas incluídas

- Assistente de cultura, praga e dimensionamento de cenário
- Central de cenários com busca, metadados, duplicação e exclusão
- Coleta com fases, talhões, contagens e importação CSV/TSV/Excel
- Mapa Leaflet, áreas experimentais e coordenadas de amostras
- Tabelas de vida por talhão e média, com MIx
- Matriz kx/Ktotal, análise de Pearson e ANOVA, gráficos SVG e ranking por critério

## Verificação de build

```powershell
Set-Location .\backend; npm run build
Set-Location ..\tabela-de-vida; npm run build
```

O aviso de bundle CommonJS do Leaflet durante o build Angular é informativo; o build é concluído.
