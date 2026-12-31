# Plano: TimeBuddy só para web

Escrito em 30/12/2026, antes de o app novo existir, e concluído no dia seguinte. Fica como registro do porquê de cada decisão: "hoje", aqui, é o app Flutter. O que cada parte faz agora está em [docs/specs/](../specs/).

O app Flutter (Android e web) vira um site rápido, claro e lilás, feito em React. O Android acaba. O endereço, as contas e as cidades salvas continuam valendo. Neste documento, "quadro" é a lista de cidades salvas de uma pessoa.

## 1. O que muda

| | Hoje | Depois |
|---|---|---|
| Tecnologia | Flutter, desenhado em canvas | React 19 + TypeScript + Vite, HTML de verdade |
| Download inicial do app, comprimido | 3,4 MB de código, mais as fontes de ícones | no máximo 160 KB |
| Plataformas | Android e web | web, no computador e no celular |
| Telas | grade, relógios e conversor separados | uma tela só, que faz as três coisas |
| Visual | índigo, 20 paletas | lilás e ameixa, claro por padrão, com tema escuro |
| Fusos | tabela presa à versão do pacote | tabela própria, conferida todo dia |
| Conta | Google + Firestore | igual, carregada só para quem entra |
| Custo | US$ 0 | US$ 0 |

### Por que vale refazer

- **Peso.** Para mostrar uma tabela de horas, o navegador baixa o motor gráfico do Flutter.
- **Texto que não é texto.** A tela é um desenho: não dá para selecionar, buscar na página nem ler bem com leitor de tela.
- **Horas erradas hoje.** O app usa as regras de fuso de 2025. Marrocos, Cuba e parte do Canadá mudaram em 2026, e nove cidades aparecem com uma hora de erro: Casablanca, El Aaiún, Vancouver, Calgary, Edmonton, Yellowknife, Winnipeg, Inuvik e Havana. Vostok, na Antártida, também está errada, por um erro antigo do catálogo.
- **Publicação travada.** Um teste feito para avisar dessa mudança passou do prazo. Um push na `main` agora falha antes de publicar.

O erro das horas não precisa esperar a troca de tecnologia: a etapa 0 corrige oito das nove cidades no app atual. Havana e Vostok ficam para o app novo.

## 2. Tecnologia

| Peça | Escolha | Motivo |
|---|---|---|
| Interface | React 19.3 com React Compiler | O `breathbar` já usa React 19.3; o compilador é novidade aqui. Com ele, mover o cursor numa grade cheia, de 20 cidades por 48 horas, ficou tão fluido quanto nas opções mais leves. Além disso, mover o cursor não redesenha as células, para a fluidez não depender só do compilador |
| Construção | Vite 8, duas páginas (site e app) num build só | 66 pacotes, contra 295 com Astro, e nenhum alerta no `npm audit` |
| Linguagem | TypeScript 7 | |
| Estilo | Tailwind 4.3, cores em variáveis CSS | Já usado em `site/` |
| Estado | zustand 5 | Pequeno, e as regras ficam fora dos componentes |
| Componentes | HTML nativo, sem biblioteca | Uma biblioteca inteira dobraria o peso. A busca de cidades era para usar a Base UI e acabou feita à mão, com o mesmo comportamento |
| Ícones | Lucide, em SVG | Acaba com o problema das fontes de ícone cortadas |
| Textos | dicionários TypeScript, pt-BR e en | Chave faltando vira erro de compilação, como o slang faz hoje |
| Testes | Vitest e Playwright, com checagem de acessibilidade | Os mesmos do portfólio |
| Formatação | Biome | O mesmo do portfólio |

**O que ficou em segundo lugar.** Svelte 5 é uns 50 KB mais leve e apareceria um pouco antes em conexão lenta. Perde por ser outro ecossistema para manter.

**Por que não Astro, que o portfólio usa.** O Astro entrega páginas prontas, quase sem JavaScript, e por isso serve bem a um site de conteúdo. O TimeBuddy é o contrário: uma tela só, em que tudo se mexe. Dentro do Astro, essa tela continuaria sendo feita em React, e o Astro cuidaria só da página de apresentação. O custo seriam 295 pacotes em vez de 66 e o TypeScript preso na versão 6.

Ele passa a valer a pena se um dia o plano incluir muitas páginas para aparecer no Google, do tipo "que horas são em Lisboa". A pesquisa de produto não recomenda isso agora: os sites grandes já ocupam essas buscas. Se mudar, a tela em React entra inteira num projeto Astro.

Trocar o React por outra opção no futuro continua barato, porque fusos, quadro e sincronização ficam em TypeScript puro.

### Pastas

```
index.html            site de apresentação, sem JavaScript obrigatório
app/index.html        o app
src/
  site/               estilo e grade viva do site de apresentação
  time/               tabela, resolvedor, faixas de hora, formatos (único lugar que conhece fusos)
  cities/             catálogo e busca
  board/              cidades salvas: regras, armazenamento, importação do app antigo
  preferences/        tema, idioma, 12h/24h, expediente
  sync/               conta e Firestore, carregados sob demanda
  share/              link, copiar texto, agenda
  ui/                 a tela
  i18n/               pt-BR.ts e en.ts
scripts/              gerar tabela de fusos, gerar catálogo
docs/specs/           as specs atuais, revisadas
```

## 3. Fusos horários

É a parte de maior risco, e a que já está provada.

- **Tabela própria**, gerada dos arquivos oficiais da IANA, a organização que mantém as regras de fuso. Vai de 10 anos atrás a 20 anos à frente e ocupa 5,3 KB para todos os 597 nomes de fuso.
- **O cálculo cabe em 56 linhas** (o "resolvedor"): recebe um fuso e um instante e devolve a hora local. Fora do período da tabela ele dá erro, nunca chuta.
- **Uma tarefa diária no GitHub** confere se saiu versão nova da IANA, refaz a tabela, testa e publica. Mesmo sem novidade, publica uma vez por semana para renovar a data da conferência. Se o site da IANA estiver fora do ar, vale a última tabela salva.
- **Rede de segurança.** A tabela guarda o dia da última conferência. Passados 30 dias, o app compara as cidades do quadro com o navegador e marca as que divergirem. A data fica visível nos ajustes. Isso importa porque o GitHub desliga tarefas agendadas depois de 60 dias sem atividade no repo.
- **Na tela**, deixam de aparecer a sigla do fuso e o selo de horário de verão. A diferença "+3h" continua, e passa a aparecer "o relógio muda em 12 dias". Tocar na cidade mostra a diferença para o UTC e a data da próxima mudança.

**Por que não usar só o navegador:** mesmo atualizado, o Chrome passou 39 dias de 2026 com alguma cidade errada, e ele não informa que versão das regras tem.

**O que já foi testado** (os casos hoje rodam em `src/time/`):

- 3.770 comparações com respostas geradas pela suíte do app atual: nenhuma diferença. Esse teste usa uma tabela mais longa, que começa em 2010, porque há casos de 2011.
- De 2016 a 2046, os 597 nomes contra o Chrome 159 e 593 contra o motor do Safari, que não aceita os outros quatro: nenhuma diferença. Esse teste foi feito à parte e não está na pasta.
- O erro de Vostok: a cidade está gravada no `cities.json` com o fuso de Urumqi e mostra uma hora a mais. O app novo corrige o catálogo e os quadros que já têm essa cidade.

### Regras que continuam valendo

As regras de tempo do `CLAUDE.md` seguem iguais, com quatro ajustes:

- Um dia pode ter de 21 a 27 horas, ou nem existir, como 30/12/2011 em Samoa. O código atual para em 26 horas; esse limite sai.
- Os apelidos de fuso saem dos arquivos da IANA, não de uma lista mantida à mão.
- Uma cidade cujo fuso a tabela não conhece nunca é apagada: fica no lugar, marcada, com a opção de trocar o fuso.
- O navegador pode devolver o nome antigo de um fuso (`Asia/Calcutta`). Todo nome é conferido na tabela e salvo como veio; as grafias só se juntam na hora de comparar, pelos pares de apelidos da IANA. O agrupamento interno da tabela não serve para isso: nele, Berlim vira Ceuta, e Londres e Lisboa viram a mesma cidade.

## 4. Conta e dados salvos

**Hospedagem:** continua no GitHub Pages, no mesmo endereço. Assim, quem usa sem conta não perde o quadro, e quem entrou com Google deve continuar conectado, o que só dá para confirmar depois da troca. Se um dia houver domínio próprio, a hospedagem indicada é a Cloudflare, e o endereço antigo precisa de uma página que leve os dados junto.

**Quem usa sem conta** nunca baixa o Firebase. O quadro abre na hora, do próprio navegador.

### O app novo lê os dados antigos, mas não mexe neles

Ele só os apaga quando a pessoa sai da conta ou a exclui. Fora isso, guarda tudo em lugares próprios: chaves novas no navegador e dois documentos novos no Firestore, ao lado dos atuais. Isso resolve três problemas de uma vez:

- **Um app Flutter ainda aberto não apaga nada do novo.** Hoje ele regrava o documento inteiro sem conferir se mudou. O mesmo vale para um app Android que alguém ainda tenha instalado.
- **Dá para voltar atrás.** Os dados antigos ficam como estavam na troca, e o que foi feito no app novo continua guardado para quando ele voltar.
- **As regras do Firestore não mudam.** As atuais já deixam cada pessoa gravar qualquer documento seu.

A contrapartida: depois da troca, o que alguém fizer numa aba antiga não aparece sozinho no app novo.

### Importação

Na primeira vez em que abre, o app novo lê o que o Flutter deixou no navegador e, para quem tem conta, os dois documentos antigos.

| Chave antiga | Conteúdo |
|---|---|
| `flutter.timebuddy.board.v1` | quadro |
| `flutter.timebuddy.preferences.v1` | preferências |
| `flutter.timebuddy.guest.v1` | marca de quem usa sem conta; sem ela, o app procura uma sessão do Google |
| `flutter.timebuddy.dirty.board`, `flutter.timebuddy.dirty.preferences` | marcas de envio pendente |
| `flutter.timebuddy.auth.webRedirect.v1` | marca de uma entrada no Google pela metade |

Os valores precisam de dois `JSON.parse`. As regras:

- **A importação fica para sempre.** Alguém pode voltar meses depois.
- **Nenhuma cidade some calada.** Ao entrar na conta, vale o quadro da conta. Se o navegador tiver cidades que ela não tem, o app mostra quais são e oferece adicionar. Hoje elas são descartadas sem aviso.
- **Nomes se atualizam.** Cada cidade salva é ligada ao catálogo novo e passa a aparecer no idioma da pessoa: "London" vira "Londres". Sem correspondência, fica o texto salvo.
- **Ao sair da conta**, as chaves novas e antigas são apagadas pelo nome, nunca com `localStorage.clear()`: o espaço é dividido com outros projetos do mesmo endereço. Pelo mesmo motivo, toda chave nova começa com `timebuddy.`; o portfólio, por exemplo, já usa uma chamada `theme`.

### Dois aparelhos mexendo no mesmo quadro

Hoje a última gravação apaga a outra. No app novo, cada documento tem um número que sobe a cada gravação, e o envio confere esse número no servidor. Se ele mudou, o app lê o quadro de lá e refaz por cima o que a pessoa fez aqui: adicionou, removeu, mudou de lugar. Nas preferências, vale a última escolha.

### Outros defeitos de hoje que não vão junto

- O botão "Excluir conta" não faz nada. O novo apaga os documentos, novos e antigos, e o login.
- Entrar por redirecionamento falha em navegadores que bloqueiam cookies de terceiros. Fica só a janela do Google, com aviso claro se ela for bloqueada.

## 5. Produto

### Uma tela só

Cada linha é uma cidade, com a hora em destaque e o dia ao lado.

- **Sem mexer em nada**, é o relógio mundial.
- **Escolhendo uma hora na grade**, é a comparação.
- **Digitando "15h em Lisboa"**, é o conversor.

Um botão "Voltar para agora" desfaz os dois últimos. Ajustes e conta abrem num painel por cima.

As regras da tela:

- **A sua cidade base é sempre a primeira linha**, mesmo que não esteja entre as salvas. Ela não conta no limite de 20.
- **Arrastar rola as horas**, como você pediu em agosto. Para escolher uma hora, toque nela, arraste a alça do cursor ou use as setas.
- **A hora escolhida tem precisão de minuto.** "15h em Mumbai" cai às 6h30 em São Paulo, e todas as linhas mostram a hora exata.
- **Digitar uma cidade que não está no quadro** mostra uma linha temporária, com a opção de adicionar. Nada é salvo sozinho.
- **A caixa de texto é um atalho.** Continuam os botões de dia anterior e dia seguinte e o campo de data do próprio navegador. O botão "Hoje" virou "Voltar para agora", e a hora se escolhe no quadro ou digitando. O limite continua em dez anos para cada lado, com aviso.
- **Quem chega pela primeira vez** cai direto na tela, com a própria hora e a busca pronta. A apresentação de três passos sai, e a conta só aparece no painel.

### Na troca

Tudo o que o app faz hoje, menos as paletas, a apresentação inicial, a sigla do fuso, o selo de horário de verão e o ajuste "A semana começa em", que não muda nada em lugar nenhum. Fica o resto: até 20 cidades, cidade base, reordenar, desfazer remoção, fusos de meia hora, horas que se repetem ou não existem, 12h/24h, expediente, segundos, pt-BR e inglês, uso sem conta e sincronização.

E mais:

1. **Nomes em português.** Hoje a busca não acha "Londres".
2. **Uma caixa** que adiciona cidade, converte hora e pula de data.
3. **Aviso de mudança de relógio** na linha da cidade.
4. **Faixas de hora que não dependem só de cor.**
5. **Teclado:** `/` busca, setas movem o cursor, `Esc` no cursor volta para agora.
6. **Amarelo nas horas que servem para todos**, na própria grade, com uma frase: "Dá para falar com todos das 10h às 12h". São as horas em que cada cidade está no expediente ou a uma hora dele. Não é a volta do planejador: não tem página, modo nem botão.

Também corrige: a grade não vira o dia à meia-noite, as datas aparecem sem o mês e não há como pular para uma data distante.

### Logo depois da troca

1. **Link com as cidades e o horário.** Abre como prévia, com "Salvar no meu quadro". Nunca apaga o quadro de quem recebe.
2. **Copiar horários** como texto, para WhatsApp e Slack.
3. **Apelido na linha:** "Ana, Lisboa".
4. **Google Agenda e arquivo .ics** a partir da hora escolhida.

### Fica para depois

Instalar e usar sem internet, hora no título da aba, grupos de cidades. O uso sem internet precisa aguentar perder os arquivos guardados: até o fim de 2027, o portfólio limpa os de todo o endereço em navegadores que ainda têm a versão antiga dele.

### Não entra

Página ou modo de planejador (já saiu duas vezes), enquetes, cronômetros, milhares de páginas automáticas, anúncios, login obrigatório.

## 6. Visual

**Lilás `#CAB4F2` é a cor da marca.** Ela ocupa áreas grandes, como o topo e o ícone. O texto sobre ela é sempre ameixa escuro: branco sobre lilás não se lê.

O tema claro é o padrão. Os ajustes continuam oferecendo claro, escuro e do sistema. Quem escolheu claro ou escuro fica como está. Já "do sistema" pode não ter sido escolha, porque o app atual grava esse valor sozinho no primeiro uso. Por isso, quem está em "do sistema" e nunca mudou nenhum ajuste passa para o claro; quem já mudou qualquer ajuste continua seguindo o sistema.

| Uso | Claro | Escuro |
|---|---|---|
| Marca | `#CAB4F2` | `#CAB4F2` |
| Fundo | `#F1EBFC` | `#140E20` |
| Superfície | `#FFFFFF` | `#1E162E` |
| Texto | `#24163F` | `#F2ECFC` |
| Texto secundário | `#574874` | `#B7AACF` |
| Contorno de controle | `#7E6C9E` | `#8A7AAB` |
| Ação | `#5E3FB0` | `#CAB4F2` |
| Horas que servem para todos | `#FFD24A` | `#FFD75E` |
| Agora | `#C8234A` | `#FF7088` |

O amarelo e o vermelho têm um uso cada, os da tabela.

### A direção: Painel

Escolhida em 30/12/2026. As horas são pontos que crescem no expediente e encolhem à noite, como num relógio de mesa. O desenho de referência é [`prototipos/visual.html`](prototipos/visual.html), que abre no navegador e ainda traz as duas direções que não ficaram, Claraboia e Partidas.

| Faixa | Forma | Claro | Escuro |
|---|---|---|---|
| Expediente | disco de 38 px, com a hora | `#5E3FB0` | `#CAB4F2` |
| No limite, uma hora antes ou depois | disco de 28 px, com a hora | `#A78DE0` | `#7F69B4` |
| Fora do expediente | ponto cheio de 9 px | `#8F78C4` | `#7563A3` |
| Madrugada | anel vazio de 9 px | `#7E6C9E` | `#8A7AAB` |

- **Números escondidos.** Os pontos pequenos não mostram a hora. Ela aparece na hora atual, na hora escolhida e, no computador, ao passar o mouse. O leitor de tela lê a hora e a faixa de todos.
- **12 horas.** A régua e os pontos seguem o formato do relógio. Com AM/PM, a régua traz as letras embaixo de cada número e o ponto só o número, de 1 a 12: dentro dele as letras ficariam com 8 px. Até 31/12/2026 os pontos iam sempre de 0 a 23, e o quadro dizia "3:00 PM" em cima e "15" embaixo.
- **Meia hora.** Cada ponto ocupa a hora inteira daquela cidade. Na Índia, a linha toda fica deslocada meio passo, e o disco continua com dois algarismos.
- **Amarelo** só na régua de horas, no topo da grade.
- **Letra:** Hanken Grotesk, 36 KB, servida pelo próprio site.
- **Forma:** botões e campos arredondados. No computador a grade fica num cartão branco; no celular, direto sobre o fundo.
- **Ícone:** quadrado lilás com pontos ameixa que crescem em volta de um ponteiro vermelho. São dois desenhos: o completo e um com quatro pontos, para 32 px ou menos.

O contraste do texto é de pelo menos 4,5:1 e o dos pontos pequenos, de 3:1. As faixas se distinguem pelo tamanho e pelo preenchimento, sem depender de cor.

## 7. Etapas

**Todas foram feitas em 30 e 31/12/2026**, na `main`, com o site antigo no ar até a troca. O que cada uma entregou está nas specs. Tamanho relativo: P, M, G.

### Etapa 0. Consertar o app atual (P)

- Na `main`, atualizar o pacote `timezone` para a versão 0.11.2 e apagar o teste que passou do prazo, como o próprio teste manda.
- No mesmo commit, apagar esse risco do `docs/roadmap.md` e corrigir a versão citada em `docs/specs/timezone_engine.md`.
- Marcar esse commit com a tag `flutter-final`. É o ponto de retorno, e precisa ser um commit que publica.

Testei o pacote novo numa cópia: das nove cidades, só Havana continua errada. Vostok também continua, porque o erro dela está no catálogo. Dos 303 testes de regras, falham só os três desse alarme.

**Pronto quando** o site publicado mostra a hora certa em Vancouver e Casablanca.

### Etapa 1. Preparar (P)

- Reescrever o `CLAUDE.md` primeiro, para o código novo não seguir regras do Flutter.
- Apagar o Flutter e criar o projeto novo, já com `site/` dentro.
- Trocar o fluxo de publicação: tipos, formatação, testes, build e envio.

**Pronto quando** o projeto gera o site e um app vazio, com todas as checagens verdes.

### Etapa 2. Fusos (M)

- Resolvedor, gerador da tabela com os pares de apelidos, faixas de hora e formatos.
- Script da tarefa diária e comparação com o navegador.
- Portar os casos de `prototipos/`.

**Pronto quando** as 3.770 comparações passam no CI com a tabela que começa em 2010, as dez cidades erradas hoje mostram a hora certa com a tabela do app e, com uma tabela velha e um fuso alterado de propósito, a cidade que diverge aparece marcada.

### Etapa 3. Quadro e cidades (M)

- Regras do quadro, preferências e leitura tolerante a dado estragado.
- Catálogo corrigido, busca, nomes em português e um código curto fixo por cidade, usado nos links.
- Importação do app antigo.

**Pronto quando**, nos testes, dados copiados do app Flutter viram o quadro novo com as mesmas cidades na mesma ordem, e a busca acha "Londres" e "London". Os testes incluem um quadro com fuso desconhecido, um com Vostok e um em que a cidade base não está salva.

### Etapa 4. A tela (G)

- Grade, cursor, caixa de texto, painel da cidade, ajustes, temas, computador e celular.
- Virada de dia à meia-noite, salto de data, aviso de mudança de relógio, teclado e leitor de tela.
- Primeira visita e quadro vazio.

**Pronto quando** dá para fazer tudo sem mouse e tudo sem teclado, a hora de qualquer ponto pequeno se descobre com um toque, uma cidade de meia hora aparece no lugar certo, o download inicial fica abaixo de 160 KB comprimidos, a checagem de acessibilidade não acha problema sério e o cursor corre liso num Android de verdade e num iPhone.

### Etapa 5. Conta e sincronização (G)

- Entrar com Google, enviar e receber o quadro, primeira entrada de quem usava sem conta e exclusão de conta.
- Documentos novos no Firestore e importação dos antigos.

**Pronto quando** passam estes casos:

- dois navegadores adicionam cidades diferentes, um deles sem internet, e as duas aparecem nos dois;
- uma cidade que só existe no navegador é oferecida para a conta;
- gravações nos documentos antigos, como as de um Flutter aberto, não mudam nada no app novo;
- "Excluir conta" apaga todos os documentos e o login.

### Etapa 6. Troca (M)

- Site de apresentação no visual novo, os dois desenhos do ícone e imagem de compartilhamento. O antigo tinha três defeitos que não foram junto: contraste baixo em alguns textos, uma grade que o teclado não alcançava e 8 px sobrando em telas de 320 px.
- Redirecionar os endereços antigos (`#/clocks`, `#/converter`, `#/settings` e os demais).
- README, specs e roadmap.
- **Sem ensaio.** A ideia era publicar antes em `/timebuddy/next/`, ao lado do app atual. Em 30/12/2026 ficou decidido fazer tudo de uma vez. No lugar dele, a importação é testada com dados copiados do app Flutter, os dados antigos ficam intactos e a volta é pela tag `flutter-final`.

**Pronto quando**, no endereço definitivo, um quadro antigo abre certo, um favorito antigo funciona e a tarefa diária rodou e mudou a data no site. O GitHub só roda tarefas agendadas a partir da `main`, então ela não pode ser testada antes.

### Etapa 7. Compartilhar (M)

- Link, copiar texto, apelido na linha e agenda.

**Pronto quando** um link aberto em outro computador mostra as mesmas cidades e o mesmo instante, sem alterar o quadro de quem abriu.

As etapas seguem essa ordem. A 7 fica por último para a troca ser menor.

## 8. O que sai, o que fica

| Sai | Fica |
|---|---|
| `lib/`, `test/`, `android/`, `web/` | `cities.json`, agora em `src/cities/`, com Vostok a corrigir, e os textos em pt-BR e en, em `prototipos/textos-do-app-atual/` |
| `pubspec.*`, `analysis_options.yaml`, `slang.yaml` | `firestore.rules`, `firebase.json` (sem a parte Flutter) |
| `scripts/check_glyphs.py` e os geradores em Dart | `docs/specs/`, revisadas |
| `docs/android_release.md` | `site/src/live-grid.ts`, agora em `src/site/`, como ponto de partida |
| 20 paletas | O projeto Firebase e os documentos |

São cerca de 24 mil linhas de Dart. Umas 4 mil são regras puras, que viram TypeScript quase uma a uma; quase metade é interface, que não se traduz: a tela é desenhada de novo. O histórico inteiro continua no git.

## 9. Riscos

| Risco | O que fazer |
|---|---|
| A tarefa diária parar e ninguém notar | Passados 30 dias, o app marca as cidades que divergirem do navegador. A data da última conferência fica nos ajustes |
| Um app Flutter aberto apagar edições novas | O app novo grava em documentos próprios |
| Alguém perder o quadro na troca | Importação testada com dados do app Flutter, e os dados antigos ficam intactos |
| Sessão do Google não passar para o app novo | Funcionou no Chrome com dados simulados. Se falhar, a pessoa entra de novo e não perde nada |
| Safari ou celular se comportarem diferente | Ainda não testado em aparelho; é critério da etapa 4 |
| Alguém usar o app Android | Não há sinal de publicação na Play Store; confirmar antes de desligar |
| A troca dar errado | Voltar para a tag `flutter-final`. As pessoas veem o quadro como estava na troca; o que fizeram no app novo reaparece quando ele voltar |

## 10. O que só você pode fazer

- Confirmar, antes da troca, que ninguém depende do app Android.
- Entrar com a conta Google real depois da troca.
- Depois da troca, remover o app Android e as chaves dele no projeto Firebase.

## 11. Em aberto

1. **Endereço:** o plano assume o atual. Um domínio próprio precisa ser decidido antes da etapa 3, porque os dados salvos no navegador não acompanham a mudança. Seria preciso uma página no endereço antigo para levá-los, e todo mundo entraria de novo na conta.
2. **Nome:** manter ou trocar, até a etapa 6. Trocar o nome não obriga a trocar o endereço.
3. **Duas cidades no mesmo fuso:** hoje o quadro recusa o Rio se São Paulo já está lá. O plano assume que passa a aceitar já na etapa 3. No começo são só duas linhas com a mesma hora; com o apelido da etapa 7, viram "Ana, São Paulo" e "Bruno, Rio".
