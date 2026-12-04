# Tabela de Vida Ecológica — UniRV

Aplicação com frontend Angular, API NestJS e PostgreSQL. O script do banco fica em `backend/database/script.sql`; há uma cópia na raiz do projeto.

## Pré-requisitos

- Node.js 20 ou superior e npm
- PostgreSQL 14 ou superior
- Banco `tabela_vida` e usuário com permissão de acesso

Em uma instalação nova, crie o usuário e o banco uma vez pelo `psql` ou pgAdmin. Troque o exemplo pela senha desejada:

```sql
CREATE ROLE admin WITH LOGIN PASSWORD 'sua-senha';
CREATE DATABASE tabela_vida OWNER admin;
```

O backend cria as tabelas e carrega os dados iniciais ao iniciar, caso o esquema ainda não exista. O terminal do PowerShell deve estar na raiz deste repositório.

## Executar

Abra dois terminais na raiz do repositório.

Terminal 1 — backend:

```powershell
Set-Location .\backend
$env:PGHOST = '127.0.0.1'
$env:PGPORT = '5432'
$env:PGUSER = 'admin'
$env:PGDATABASE = 'tabela_vida'
$env:PGPASSWORD = Read-Host 'Senha do PostgreSQL'
npm install
npm run start:dev
```

Terminal 2 — frontend:

```powershell
Set-Location .\tabela-de-vida
npm install
npm start
```

Abra `http://localhost:4200`. A API fica em `http://localhost:3000/api` e a verificação de conexão em `/api/health`.

## Funcionalidades

- Assistente de cultura, praga e configuração do cenário
- Central para pesquisar, editar, duplicar e excluir cenários
- Coleta por talhão e fase, com matriz de contagens
- Mapa Leaflet, edição de coordenadas e realocação por clique
- Importação de CSV/TSV e XLSX
- Tabelas de vida por talhão e média, incluindo indicadores de mortalidade e MIx
- Aba 4: matriz de kx e Ktotal por talhão, com média e erro padrão
- Aba 5: correlação de Pearson com teste t e p-valor, além da ANOVA da regressão por estágio
- Aba 6: inclinações bi, indicação do estágio crítico e gráficos SVG de dispersão com reta de regressão
- Imagens locais de culturas e pragas em `tabela-de-vida/public/assets`
