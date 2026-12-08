# Roteiro de apresentação — Entrega final

**Apresentador:** Gabriel Rosa Ataides  
**Duração alvo:** 13 a 14 minutos  
**Formato:** demonstração ao vivo no navegador, com API NestJS e PostgreSQL conectados. A gravação deve mostrar também a tela/código quando a fala abordar backend ou persistência.

> Este roteiro segue as 12 suítes e os casos TC-01.1 a TC-12.2 do PDF `suites_de_testes_azure.pdf`. O enunciado pede vídeo de 8–15 minutos e sistema executando ao vivo. O PDF descreve trabalho em dupla; Gabriel informou que apresentará sozinho. Isso pode depender de autorização do professor.

## Antes de gravar

- Inicie PostgreSQL, API e Angular; confirme `/api/health` com `"banco":"conectado"` e abra `http://localhost:4200`.
- O catálogo do assistente contém Milho → Cigarrinha-do-milho (*Dalbulus maidis*), confirmado na aplicação. A lista atual de cenários salvos tem Milho → Lagarta-do-cartucho; crie antes da gravação um cenário próprio para Cigarrinha pelo assistente. Não confunda as duas pragas.
- A planilha `dados.xlsx` apresenta fases `Ovo`, `N1` a `N4`, mas não identifica explicitamente a praga. Só a use como coleta da Cigarrinha se você confirmar que os dados são desse ensaio; caso contrário, registre dados próprios ou explique que está demonstrando a estrutura do sistema.
- Deixe preparados Soja/Percevejo-marrom, Milho/Cigarrinha e Algodão; use um cenário de teste que possa ser removido depois.
- Separe um arquivo de importação TSV com fases e contagens válidas. Evite executar os casos destrutivos sobre os cenários originais.
- Grave em 720p ou 1080p, maximize o navegador e feche notificações. Não mostre a senha do banco.
- O build atual de frontend e backend foi conferido. A gravação ainda precisa confirmar o funcionamento dos serviços locais e os fluxos na interface.

## Fala e demonstração

### 0:00–0:45 — Abertura e arquitetura

**Na tela:** página inicial e navegador em `localhost:4200`.

**Fala:** “Olá, sou Gabriel Rosa Ataides. Vou apresentar o Sistema Web de Tabela de Vida Ecológica e Análise de Fator-Chave da UniRV. O frontend foi desenvolvido em Angular, a API em NestJS e os dados são persistidos no PostgreSQL. Vou percorrer as doze suítes do plano de testes e mostrar os fluxos principais com o sistema conectado.”

### 0:45–1:35 — TS-01: navegação, contexto e reatividade

**Na tela:** selecione o cenário de Soja, percorra as abas 0 a 7 e depois selecione o cenário Milho/Cigarrinha criado no assistente; abra coleta, tabela e análise.

**Fala:** “O contexto acompanha o cenário ativo. Ao trocar entre Soja e Milho, as telas e análises acompanham o respectivo conjunto de talhões. A edição da coleta alimenta os cálculos das abas analíticas.”

### 1:35–2:20 — TS-03: assistente e dimensionamento

**Na tela:** escolha Milho, avance e selecione Cigarrinha-do-milho (*Dalbulus maidis*); configure o cenário, responsável, área, talhões e amostras. Confira o total de pontos. Crie o cenário com a fonte de dados que você conseguiu validar e confirme que ele aparece na central.

**Fala:** “Ao escolher Milho, o assistente oferece Cigarrinha-do-milho, *Dalbulus maidis*, além de outras pragas do catálogo. O cenário salvo que já existia era de Lagarta-do-cartucho; agora criei este cenário específico para Cigarrinha. O sistema calcula o esforço amostral pelo produto de talhões e amostras.”

### 2:20–3:35 — TS-04 e TS-05: central, busca e ciclo do cenário

**Na tela:** recolha e expanda linhas, pesquise por cultura, abra a edição de metadados, salve; duplique um cenário e exclua apenas a cópia de teste.

**Fala:** “A central permite localizar os cenários, consultar os detalhes e editar seus metadados. Também posso duplicar um cenário para preservar sua coleta e remover a cópia de teste. A exclusão do último cenário deve ser bloqueada; não vou apagar os dados principais durante a apresentação.”

### 3:35–5:15 — TS-02 e TS-06: coleta, fases, talhões e persistência

**Na tela:** abra Coleta, altere uma contagem, acrescente uma fase de teste e um talhão; mostre a soma da fase e navegue até a tabela de vida. Depois remova os elementos temporários. Recarregue a página e confirme a contagem persistida.

**Fala:** “A matriz organiza contagens por fase, talhão e amostra. A soma da fase muda junto com a edição. Também é possível inserir uma fase e um talhão e removê-los após a demonstração. A atualização permanece depois de recarregar porque é sincronizada com a API e salva no PostgreSQL.”

### 5:15–6:20 — TS-07: mapa e coordenadas

**Na tela:** mostre as áreas experimentais, selecione uma área/camada e use o modo de clique para realocar um talhão. Edite uma coordenada manualmente e confira o marcador.

**Fala:** “O mapa Leaflet apresenta os pontos de amostragem e permite ajustar a posição do talhão ou as coordenadas GPS das amostras. A posição é persistida junto à coleta. A visualização dos mapas-base depende do acesso aos tiles de mapa durante a gravação.”

### 6:20–7:10 — TS-08: importação

**Na tela:** abra Importar, preencha o exemplo, escolha adicionar como novos talhões, confira o TSV e importe. Mostre também uma validação de texto vazio, sem confirmar alteração.

**Fala:** “O importador aceita colagem de dados tabulares e arquivo CSV, TSV ou planilha compatível. Há modos para substituir a coleta, adicionar talhões ou atualizar um talhão. Antes de importar, confiro o conteúdo e o modo selecionado.”

### 7:10–8:30 — TS-09: tabela por talhão e tabela média/MIx

**Na tela:** abra Tabela de Vida, selecione um talhão, mostre Lx, dx, lx, qx, rx, Sx, kx e Ktotal; alterne o modo de 100rx. Em Tabela Média, mostre médias e MIx.

**Fala:** “A tabela por talhão mostra sobrevivência, mortalidade e fator k por fase. A tabela média resume os talhões e apresenta MIx e sua participação. Valores nulos ou zero são tratados para evitar resultados inválidos nos cálculos.”

### 8:30–10:15 — TS-10: matriz k, Pearson e ANOVA

**Na tela:** abra a matriz k e mostre talhões, fases, Ktotal e resumos estatísticos. Na aba Pearson/ANOVA, mostre a matriz triangular entre fases, correlações por estágio, a decomposição de regressão/resíduo/total e a tabela dos coeficientes com intervalos de confiança de 95%.

**Fala:** “A matriz relaciona os valores kx e Ktotal por talhão, com média, desvio padrão e erro padrão. A aba seguinte mostra correlação de Pearson entre fases e a relação do kx com Ktotal, além dos componentes da ANOVA por estágio. A leitura dos resultados depende do número de talhões e da variação observada nos dados.”

### 10:15–11:45 — TS-11: gráficos e ranking

**Na tela:** abra Fator-chave e percorra os gráficos SVG de inclinações, flutuação e dispersão. Depois abra Ranking e alterne os critérios Podoler/Rogers + Varley/Gradwell, MIx, 1/Sx e R².

**Fala:** “A aba de gráficos permite comparar inclinações, visualizar a flutuação de kx e inspecionar os talhões em gráficos de dispersão com reta de regressão. O ranking reorganiza os estágios conforme o critério selecionado. A posição no ranking é um apoio à interpretação e deve ser considerada junto aos dados de campo.”

### 11:45–13:10 — TS-12: integração, API e banco real

**Na tela:** abra `/api/health`, depois a API do cenário selecionado; volte ao sistema, recarregue e reabra a coleta e o ranking. Se possível, mostre no DBeaver a mesma base e uma consulta somente leitura ao cenário/contagens.

**Fala:** “Esta etapa confere o fluxo integrado: cenário, coleta, GPS, cálculos e ranking. A API NestJS atende em `/api`, e o endpoint de saúde informa se o PostgreSQL está conectado. Ao reabrir o cenário após recarregar, os dados retornam do banco. O motor de cálculo da API também está disponível para comparar o resultado com as telas.”

### 13:10–13:40 — Encerramento

**Na tela:** retorne à central de cenários.

**Fala:** “Esse foi o Sistema Web de Tabela de Vida Ecológica e Análise de Fator-Chave, apresentado por Gabriel Rosa Ataides. O código, scripts de inicialização e instruções estão no repositório. Obrigado.”

## Conferência final para o Classroom

- Duração entre 8 e 15 minutos; fala audível e textos legíveis.
- Os serviços estavam ativos durante a demonstração e o `/api/health` confirmou a conexão ao PostgreSQL.
- Foram demonstrados os fluxos das doze suítes, sem apagar cenários/dados originais.
- Anexar MP4 ou link com acesso liberado e link do repositório Git; incluir backend, `tabela-de-vida`, `script.sql` e scripts `start-*`.
