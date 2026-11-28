# Tabela de Vida Ecológica — UniRV

Aplicação com frontend Angular, API NestJS e PostgreSQL. O script de banco fica em `backend/database/script.sql` (também há uma cópia em `script.sql`).

## Pré-requisitos

- Node.js 20 ou superior e npm
- PostgreSQL com o banco `tabela_vida` e o usuário `admin`

No ambiente local atual, o serviço do Windows está parado, mas o cluster existente pode ser iniciado manualmente na porta 5433. Isso mantém os dados existentes e não exige alterar o serviço do sistema:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' start -D 'C:\Program Files\PostgreSQL\18\data' -o '-p 5433' -w
```

O terminal precisa estar dentro da pasta do projeto; executar `npm` em `C:\Users\Gabriel` resulta em `package.json` não encontrado.

O backend cria as tabelas e carrega os dados iniciais ao iniciar, caso ainda não encontre o esquema. Para usar outras credenciais, defina `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME` no terminal antes de iniciar.

## Executar

Abra dois terminais. Em cada um, entre primeiro na pasta do projeto. No PowerShell da captura, os comandos completos são:

```powershell
Set-Location "$env:USERPROFILE\.gemini\antigravity\scratch\sistema\backend"
$env:PGPORT = '5433'
$env:PGUSER = 'admin'
$env:PGPASSWORD = Read-Host 'Senha do PostgreSQL'
npm install
npm run start:dev
```

```powershell
Set-Location "$env:USERPROFILE\.gemini\antigravity\scratch\sistema\tabela-de-vida"
npm install
npm start
```

Abra `http://localhost:4200`. A API fica em `http://localhost:3000/api`.

## Funcionalidades

- Assistente de cultura, praga e configuração do cenário
- Central para pesquisar, editar, duplicar e excluir cenários
- Coleta por talhão e fase, com matriz de contagens
- Mapa Leaflet, edição de coordenadas e realocação por clique
- Importação de CSV/TSV e XLSX
- Tabelas de vida por talhão e média, incluindo indicadores de mortalidade e MIx
- Imagens locais de culturas e pragas em `tabela-de-vida/public/assets`
