# Manual do Utilizador — Suspensão Automática de Benefícios por Pace

**CheckCadete · 42 Luanda**
Destinatários: membros do staff (pedagogia e administração)

---

## Índice

1. [Para que serve esta funcionalidade](#1-para-que-serve-esta-funcionalidade)
2. [Conceitos importantes (glossário)](#2-conceitos-importantes-glossário)
3. [Como funciona, em resumo](#3-como-funciona-em-resumo)
4. [De onde vêm os dados do pace](#4-de-onde-vêm-os-dados-do-pace)
5. [Configurar os avisos automáticos da Intra (webhooks)](#5-configurar-os-avisos-automáticos-da-intra-webhooks)
6. [Importar a lista de estudantes do SMT (ficheiro CSV)](#6-importar-a-lista-de-estudantes-do-smt-ficheiro-csv)
7. [Regras: definir quem é avaliado e a partir de quando](#7-regras-definir-quem-é-avaliado-e-a-partir-de-quando)
8. [O relatório da regra (simulação)](#8-o-relatório-da-regra-simulação)
9. [Activar a regra](#9-activar-a-regra)
10. [O que acontece depois de a regra estar activa](#10-o-que-acontece-depois-de-a-regra-estar-activa)
11. [Quem nunca é suspenso](#11-quem-nunca-é-suspenso)
12. [Isentar um estudante](#12-isentar-um-estudante)
13. [Alterar, pausar ou desactivar uma regra](#13-alterar-pausar-ou-desactivar-uma-regra)
14. [O limite de segurança](#14-o-limite-de-segurança)
15. [Consultar estudantes e o histórico](#15-consultar-estudantes-e-o-histórico)
16. [O que o estudante vê](#16-o-que-o-estudante-vê)
17. [Suspensão por pace vs. bloqueio manual](#17-suspensão-por-pace-vs-bloqueio-manual)
18. [Plano recomendado para o prazo da Turma 2 (5 de Novembro)](#18-plano-recomendado-para-o-prazo-da-turma-2-5-de-novembro)
19. [Perguntas frequentes e resolução de problemas](#19-perguntas-frequentes-e-resolução-de-problemas)
20. [Responsabilidades: staff e equipa técnica](#20-responsabilidades-staff-e-equipa-técnica)
21. [Anexo: onde fazer cada acção](#21-anexo-onde-fazer-cada-acção)

---

## 1. Para que serve esta funcionalidade

A 42 Luanda decidiu que **o acesso aos benefícios depende do cumprimento do Pace 18**. Até agora, para suspender um estudante, alguém do staff tinha de o bloquear à mão, um a um, e lembrar-se de o desbloquear quando ele voltasse a cumprir.

Com esta funcionalidade, o CheckCadete passa a fazer isso **sozinha**:

- **Suspende** os benefícios dos estudantes que estão acima do pace definido pelo staff, depois do prazo.
- **Repõe** os benefícios automaticamente quando o estudante volta a cumprir (por exemplo, quando muda o pace para 18).
- **Não suspende por pace** estudantes que estejam em freeze, em blackhole, com a conta fechada, ou que o staff tenha isentado.
- **Regista tudo** num histórico: quem foi suspenso, quando, porquê e com que pace.

### Que benefícios são suspensos

| Benefício | Efeito da suspensão |
|---|---|
| Refeições | O estudante não consegue registar a refeição na leitura do QR Code |
| Inscrição em eventos geridos pelo CheckCadete | O estudante não pode ser inscrito como participante |

> **Importante sobre freeze:** freeze não conta como suspensão por pace. No entanto, enquanto o freeze estiver activo, os benefícios presenciais também ficam indisponíveis, porque o estudante está oficialmente pausado e não deve usar refeições/eventos como estudante activo.

### O que **não** é afectado

- O estudante **continua a conseguir entrar** na aplicação CheckCadete. Isto é intencional: assim pode ver o motivo e saber o que precisa de fazer.
- A suspensão **não altera nada na Intra** da 42. Só diz respeito aos benefícios geridos pelo CheckCadete.
- O **bloqueio manual** que já existia continua a funcionar exactamente como antes e é independente desta funcionalidade (ver [secção 17](#17-suspensão-por-pace-vs-bloqueio-manual)).

### O princípio mais importante: nada acontece sem a confirmação do staff

O CheckCadete **nunca suspende ninguém** só porque recebeu dados. Primeiro é preciso:

1. Criar uma **regra** para uma turma.
2. Ver o **relatório** com a lista de quem seria suspenso.
3. **Confirmar** a regra, escrevendo o número de estudantes que aparece no relatório.

Até essa confirmação, a regra funciona apenas como **simulação**.

---

## 2. Conceitos importantes (glossário)

| Termo | Significado |
|---|---|
| **Pace** | Ritmo escolhido ou atribuído ao estudante na Intra, em meses (ex.: 15, 18, 22, 24). Quanto **maior** o número, **mais lento** é o ritmo. "Acima do Pace 18" significa pace 22, 24, etc. |
| **Milestone** | Etapa do percurso do estudante, definida pela 42. |
| **Prazo da milestone** | Data limite que a **42** define para o estudante concluir a milestone actual. É informativa: o CheckCadete mostra-a mas **não a usa** para suspender. |
| **Prazo da regra** | Data e hora definidas pelo **staff** no CheckCadete a partir das quais as suspensões são aplicadas (ex.: fim do dia 5 de Novembro). |
| **Turma** | Grupo de estudantes que começou o cursus na mesma data. O CheckCadete identifica a turma pela **data de início do cursus** (coluna "start_cursus" do SMT). |
| **Freeze** | Pausa aprovada no percurso do estudante (gerida na Intra). Estudantes em freeze **nunca** são suspensos por pace, mas não usam benefícios presenciais enquanto o freeze estiver activo. |
| **Blackhole** | Estudante que saiu do percurso por ter ultrapassado o prazo do blackhole. É ignorado. |
| **Conta fechada** | Conta marcada como fechada na Intra (por exemplo "agu" ou "black_hole" na coluna "closed" do SMT). É ignorada. |
| **SMT** | *Student Management Tool*, ferramenta do staff na Intra que permite exportar a lista de estudantes em CSV. |
| **CSV** | Ficheiro de tabela (abre no Excel) exportado do SMT. |
| **Webhook** | Aviso automático que a Intra envia à CheckCadete sempre que algo muda (pace ou freeze de um estudante). |
| **Secret** | Palavra-passe longa partilhada entre a Intra e o CheckCadete que prova que o aviso vem mesmo da 42. |
| **Regra** | Configuração criada pelo staff: que turma, qual o pace máximo e a partir de quando se aplica. |
| **Simulação** | Estado de uma regra que **só produz relatório**: ninguém é suspenso. |
| **Activa / em vigor** | Estado de uma regra confirmada pelo staff: as suspensões são aplicadas a partir do prazo. |
| **Benefícios indisponíveis por freeze** | Bloqueio temporário de refeições/eventos enquanto o estudante está em freeze. Não é castigo por pace e termina quando o freeze termina. |
| **Suspensão** | Perda temporária dos benefícios por incumprimento do pace. É levantada automaticamente quando o estudante volta a cumprir. |
| **Isenção** | Decisão manual do staff de nunca suspender um estudante específico, com um motivo. |
| **Histórico (auditoria)** | Registo de todas as suspensões, reposições e isenções. |

---

## 3. Como funciona, em resumo

```
  Intra da 42                         CheckCadete                              Estudante
 ─────────────                      ─────────────                            ───────────
  Pace muda      ── aviso ──▶  ┐
  Freeze muda    ── aviso ──▶  ├─▶  Estado de cada estudante  ─▶  Avaliação  ─▶  Refeições /
  CSV do SMT     ── staff ──▶  ┘    (pace, freeze, turma...)      pelas regras    Eventos
                                                                    do staff
```

1. O CheckCadete guarda, para cada estudante, o **último estado conhecido**: pace, milestone, turma, se está em freeze, se está em blackhole, etc.
2. Esse estado chega de duas formas: **avisos automáticos da Intra** (webhooks) e **ficheiros CSV** importados pelo staff.
3. Sempre que um estado muda, o CheckCadete **avalia** o estudante segundo as **regras** criadas pelo staff.
4. Além disso, **a cada hora** (ao minuto 5 de cada hora: 00:05, 01:05, 02:05…) o CheckCadete reavalia **todos** os estudantes. É isto que faz as suspensões começarem quando o prazo passa, mesmo que ninguém mude nada nesse dia.
5. O resultado é aplicado nas **refeições** e nos **eventos**.

---

## 4. De onde vêm os dados do pace

A API da Intra que o CheckCadete já usava **não fornece o pace**. Por isso há duas fontes, que se completam:

### 4.1 Avisos automáticos da Intra (webhooks): a fonte principal

- Configurados uma vez pelo staff na Intra (ver [secção 5](#5-configurar-os-avisos-automáticos-da-intra-webhooks)).
- Sempre que o pace ou o freeze de um estudante muda, a Intra avisa o CheckCadete **em poucos segundos**.
- **Vantagem:** tempo real. Se um estudante mudar o pace para 18 depois de suspenso, os benefícios são repostos quase de imediato.
- **Limitação:** os avisos só chegam **quando algo muda**. Por isso não chegam a conhecer os estudantes cujo pace não mudou desde que a ligação foi feita. Se o CheckCadete estiver desligada no momento do aviso (falha de luz ou de internet na escola), esse aviso **pode perder-se**.

### 4.2 Ficheiro CSV do SMT: a carga inicial e a rede de segurança

- Exportado pelo staff no SMT e importado no CheckCadete (ver [secção 6](#6-importar-a-lista-de-estudantes-do-smt-ficheiro-csv)).
- Traz o **estado de todos** os estudantes de uma vez.
- **Serve para:**
  - a **primeira carga** (antes de existirem avisos);
  - **corrigir** avisos perdidos (por exemplo, depois de uma falha no servidor);
  - garantir dados **actualizados antes de um prazo**.
- **Limitação:** o CSV **não indica se o estudante está em freeze**. Essa informação só chega pelos avisos automáticos da Intra.

### 4.3 Quando as duas fontes dizem coisas diferentes

Vale sempre **a informação mais recente**. Se o CSV for importado hoje às 10h e um aviso da Intra chegar às 11h, vale o aviso. Se depois importar outro CSV às 12h, vale o CSV.

### 4.4 Estudantes identificados de formas diferentes

Os avisos de pace da Intra identificam o estudante pelo **número interno da Intra**. O CSV identifica-o pelo **login**. O CheckCadete junta automaticamente as duas informações no mesmo estudante assim que descobre que são a mesma pessoa (por exemplo, quando o estudante já entrou no CheckCadete alguma vez, ou quando chega um aviso de freeze, que traz as duas coisas). Não é preciso fazer nada.

### 4.5 Só conta o campus de Luanda

Avisos ou linhas do CSV de **outros campus** são ignorados.

---

## 5. Configurar os avisos automáticos da Intra (webhooks)

Isto é feito **uma única vez**, com a ajuda da equipa técnica.

### 5.1 Antes de começar

A equipa técnica tem de entregar ao staff:

- **O endereço (URL)** de cada aviso, por exemplo:
  - Pace: `https://<endereço-da-checkcadete>/api/v1/webhooks/42/pace`
  - Freeze (estado do estudante): `https://<endereço-da-checkcadete>/api/v1/webhooks/42/freeze-user`
  - Freeze (cada pedido de freeze, opcional): `https://<endereço-da-checkcadete>/api/v1/webhooks/42/freeze`
- **Dois secrets** (palavras-passe longas): um para o **pace** e outro para o **freeze**.

> ⚠️ **Os secrets são confidenciais.** Quem os tiver pode enviar dados falsos à CheckCadete. Não os envie por Slack ou por email em grupos. Partilhe-os pessoalmente ou por um canal privado e seguro.

> ⚠️ **O CheckCadete tem de estar acessível a partir da internet.** Se o servidor estiver só na rede interna da escola, a Intra não consegue entregar os avisos. Isto é responsabilidade da equipa técnica.

### 5.2 Passo a passo na Intra

1. Entre na Intra com a conta de staff.
2. Abra **Student Management** e depois **Webhooks**.
3. Na secção **Pace System Webhooks → User**:
   - Em **Webhook URL**, cole o endereço do **pace**.
   - Em **Webhook Secret**, cole o **secret do pace**.
   - Clique em **Save**.
4. Na secção **Freeze Management Webhooks → User**:
   - Em **Webhook URL**, cole o endereço **freeze-user**.
   - Em **Webhook Secret**, cole o **secret do freeze**.
   - Clique em **Save**.
5. (Opcional) Na secção **Freeze Management Webhooks → Freeze**:
   - URL **freeze** e o **mesmo secret do freeze**.
   - Clique em **Save**.
   - O CheckCadete só guarda estes avisos para consulta. Não são necessários para as suspensões.
6. **Não** é preciso configurar "Alumni Management Webhooks".

### 5.3 Depois de configurar

- Peça à equipa técnica para confirmar que os avisos estão a chegar. Ela consegue ver cada aviso recebido e se teve algum problema.
- Se um dia um secret for alterado, tem de ser alterado **nos dois lados** (Intra e CheckCadete) ao mesmo tempo. Caso contrário, os avisos são recusados.
- Se apagar um webhook na Intra (**Delete**), o CheckCadete deixa de receber esses avisos. As suspensões continuam a funcionar, mas apenas com os dados dos CSV.

---

## 6. Importar a lista de estudantes do SMT (ficheiro CSV)

### 6.1 Quando importar

- **Obrigatoriamente na primeira vez**, antes de criar a primeira regra.
- **Antes de cada prazo** (de preferência no próprio dia), para garantir dados actualizados.
- **Depois de qualquer falha** do servidor do CheckCadete ou da internet da escola.
- **Sempre que houver dúvidas** sobre os dados de algum estudante.

Importar várias vezes **não causa problemas**: cada importação apenas actualiza os dados.

### 6.2 Exportar o ficheiro no SMT

1. Na Intra, abra **Student Management → Student Management Tool**.
2. Nos filtros:
   - **Campus:** 42 Luanda.
   - Pode filtrar por **Cursus start** para exportar apenas uma turma, ou deixar sem filtro para exportar todas.
   - **Não** filtre por pace: o CheckCadete precisa também dos estudantes que cumprem, para saber quem deve ser reposto.
3. Em **Columns**, escolha **exactamente estas colunas** (todas são obrigatórias):

   | Coluna no CSV | O que é |
   |---|---|
   | `login` | Login do estudante |
   | `blackhole_status` | `still_running` (activo) ou `blackholed` |
   | `closed` | Vazio, ou o motivo de a conta estar fechada (`agu`, `black_hole`…) |
   | `campus_name` | Nome do campus |
   | `start_cursus` | Data de início do cursus (identifica a turma) |
   | `pace` | Pace actual |
   | `milestone` | Milestone actual |
   | `deadline` | Prazo da milestone |

4. Clique em **Export to CSV**.
5. **Não abra nem altere o ficheiro no Excel antes de importar.** O Excel pode mudar o formato das datas e dos números, e o ficheiro pode ser recusado.

### 6.3 Importar no CheckCadete

1. No CheckCadete, use a acção **Importar CSV do SMT** (ver [Anexo](#21-anexo-onde-fazer-cada-acção)).
2. Escolha o ficheiro exportado.
3. Confirme.

### 6.4 Resultado da importação

Se correr bem, o CheckCadete indica:

| Informação | Significado |
|---|---|
| Linhas no ficheiro | Total de estudantes no CSV |
| Importados | Estudantes do campus de Luanda que foram actualizados |
| Ignorados (outro campus) | Linhas de outros campus |
| Avaliados / suspensos / repostos | O que mudou nas suspensões por causa desta importação |

> Se ainda não existir nenhuma regra activa, a importação **não suspende ninguém**. Apenas guarda os dados.

### 6.5 Se o ficheiro for recusado

A regra é: **se uma única linha tiver um erro, nada é importado**. Assim nunca fica uma importação "a meio", com parte dos dados novos e parte antigos.

| Mensagem | Causa | O que fazer |
|---|---|---|
| "Faltam colunas no CSV: …" | Alguma das 8 colunas não foi seleccionada no SMT | Exporte de novo com todas as colunas |
| "O ficheiro tem N linha(s) com erros" | Há valores inválidos. A mensagem indica **o número da linha** e o problema (ex.: "Campo pace inválido") | Exporte de novo do SMT sem alterar o ficheiro |
| "Login X repetido" | O mesmo estudante aparece duas vezes | Exporte de novo |
| "Nenhuma linha do campus 42 Luanda" | O filtro de campus estava errado | Exporte com o filtro **Campus = 42 Luanda** |
| "Não foi possível interpretar o ficheiro CSV" | O ficheiro foi alterado ou não é um CSV | Exporte de novo e não o abra no Excel |

---

## 7. Regras: definir quem é avaliado e a partir de quando

Uma **regra** diz à CheckCadete: *"para esta turma, quem estiver acima deste pace perde os benefícios a partir desta data"*.

**Estudantes de turmas sem regra nunca são suspensos.** Por exemplo, enquanto não existir uma regra para a Turma 1, nenhum estudante da Turma 1 é afectado, mesmo que esteja acima do Pace 18.

### 7.1 Campos de uma regra

| Campo | Explicação | Exemplo (Turma 2) |
|---|---|---|
| **Nome** | Nome livre para identificar a regra. Aparece no motivo da suspensão que o estudante vê. | `Turma 2 – Pace 18` |
| **Início do cursus: de** | Primeiro dia de início do cursus abrangido | `2025-06-09` |
| **Início do cursus: até** | Último dia de início do cursus abrangido (**incluído**) | `2025-06-09` |
| **Pace máximo** | Os benefícios são suspensos quando o pace é **maior** do que este valor. Quem tem **exactamente** este valor cumpre. Se não for indicado, é 18. | `18` |
| **Prazo da regra** | Data e hora, **com fuso horário**, a partir da qual as suspensões começam | `2026-11-06T00:00:00+01:00` |

### 7.2 Como escolher as datas da turma

- Se toda a turma começou no mesmo dia, use o mesmo dia em "de" e "até". A Turma 2 começou toda a **2025-06-09** e a Turma 1 a **2024-05-13**.
- Se uma turma tiver estudantes com datas de início diferentes (por exemplo, entradas tardias), use um intervalo que as cubra a todas, por exemplo de `2025-06-01` a `2025-06-30`.
- A data de início de cada estudante aparece na coluna `start_cursus` do SMT.

### 7.3 Como escrever o prazo correctamente

O prazo inclui sempre o **fuso horário**, para não haver dúvidas sobre a hora. Luanda está em **+01:00**.

- "Até ao **final do dia 5 de Novembro**" significa que as suspensões começam à **meia-noite do dia 6**: `2026-11-06T00:00:00+01:00`.
- "A partir das 8h do dia 10 de Dezembro" escreve-se `2026-12-10T08:00:00+01:00`.

Como a verificação automática corre ao minuto 5 de cada hora, com o prazo à meia-noite do dia 6 as suspensões aparecem por volta das **00:05 do dia 6**.

### 7.4 Regras que não são permitidas

- **Duas regras activas para as mesmas datas de início.** O CheckCadete recusa, porque não saberia qual aplicar. Para mudar a regra de uma turma, altere a existente ou desactive-a primeiro.
- Datas com "de" depois de "até".

### 7.5 Uma regra nova começa sempre em simulação

Ao criar a regra, ela fica em **simulação**: **ninguém é suspenso**, mesmo que o prazo já tenha passado. O passo seguinte é ver o **relatório**.

---

## 8. O relatório da regra (simulação)

O relatório responde à pergunta: **"Com os dados que temos hoje, quem seria suspenso quando o prazo passar?"**

O relatório **ignora o prazo de propósito**: mesmo semanas antes do prazo, mostra quem seria suspenso se o prazo fosse hoje. Assim o staff pode acompanhar a evolução e avisar os estudantes a tempo.

### 8.1 O que o relatório mostra

| Informação | Significado |
|---|---|
| **Estudantes** | Total de estudantes da turma conhecidos pelo CheckCadete |
| **A suspender** | Quantos estão acima do pace máximo e seriam suspensos |
| **Cumprem** | Quantos têm pace igual ou inferior ao máximo |
| **Fora da avaliação** | Quantos não são avaliados, e porquê (ver tabela abaixo) |
| **Número a confirmar** | O número que tem de ser escrito para activar a regra (igual a "A suspender") |
| **Prazo já passou?** | Se o prazo da regra já foi atingido |
| **Dados mais antigos** | Data da informação de pace mais antiga da turma. Se for de há muitos dias, importe um CSV novo antes de decidir. |
| **Lista "a suspender"** | Para cada estudante: login, pace, milestone, prazo da milestone, origem dos dados (aviso da Intra ou CSV) e data, e se já está suspenso neste momento |

### 8.2 Motivos para um estudante ficar fora da avaliação

| Motivo | Explicação |
|---|---|
| Isento pelo staff | Foi isentado manualmente ([secção 12](#12-isentar-um-estudante)) |
| Estudante em blackhole | `blackhole_status` = `blackholed` no SMT |
| Conta fechada na Intra | A coluna `closed` não está vazia (ex.: `agu`, `black_hole`) |
| Estudante em freeze | A Intra indicou que está em freeze |
| Sistema de pace não activado | A Intra indicou que o pace não está activo para este estudante |
| Sem dados de pace | Não há informação de pace para o estudante |
| Estudante de outro campus | Os dados indicam outro campus |

### 8.3 Exemplo real (Turma 2, dados de 7 de Outubro de 2026)

Com o CSV exportado do SMT nessa data:

| | Estudantes |
|---|---|
| Total da turma | 164 |
| Em blackhole (fora da avaliação) | 34 |
| **Activos** | **130** |
| Pace 15 | 4 |
| Pace 18 | 12 |
| Pace 22 | 77 |
| Pace 24 | 37 |
| **Seriam suspensos (pace 22 ou 24)** | **114** |
| Cumprem (pace 15 ou 18) | 16 |

**Com os dados dessa data, 114 dos 130 estudantes activos da Turma 2 (88%) perderiam os benefícios.** É um número elevado. Recomenda-se acompanhar o relatório regularmente até ao prazo e reforçar a comunicação com os estudantes.

---

## 9. Activar a regra

Activar significa dizer à CheckCadete: **"vi o relatório, concordo, aplica as suspensões a partir do prazo"**.

### 9.1 Passo a passo

1. Importe um **CSV actualizado** ([secção 6](#6-importar-a-lista-de-estudantes-do-smt-ficheiro-csv)).
2. Abra o **relatório** da regra e reveja a lista.
3. Anote o **número a confirmar**.
4. Use a acção **Activar regra** e escreva esse número.

### 9.2 Porque é preciso escrever o número

É uma confirmação de segurança, com dois objectivos:

- Garantir que quem activa **viu mesmo** o relatório e sabe quantos estudantes vão ser afectados.
- Garantir que **os dados não mudaram** entre o momento em que viu o relatório e o momento em que activou.

Se, entretanto, chegaram avisos da Intra ou foi importado outro CSV e o número mudou, a activação é **recusada** com a mensagem *"O relatório indica agora X estudante(s) a suspender, mas foi confirmado Y. Reveja o relatório e confirme de novo."* Basta abrir o relatório outra vez e confirmar com o número novo.

### 9.3 Activar antes ou depois do prazo

| Situação | O que acontece |
|---|---|
| Activada **antes** do prazo | Ninguém é suspenso até ao prazo. A partir do prazo, a verificação automática de hora a hora aplica as suspensões. |
| Activada **depois** do prazo | As suspensões são aplicadas **imediatamente**. |

---

## 10. O que acontece depois de a regra estar activa

A partir do prazo, o CheckCadete mantém tudo actualizado **sem intervenção do staff**:

| Acontecimento | Resultado | Quando |
|---|---|---|
| O prazo passa | Os estudantes acima do pace são suspensos | Na verificação seguinte (ao minuto 5 da hora) |
| Estudante suspenso muda o pace para 18 (ou menos) na Intra | Benefícios repostos | Segundos depois, se os avisos estiverem configurados; senão, na próxima importação de CSV |
| Estudante que cumpria passa para pace acima do máximo | Suspenso | Segundos depois (aviso da Intra), ou na próxima importação |
| Estudante suspenso entra em freeze | A suspensão por pace é levantada, mas refeições/eventos continuam indisponíveis por freeze | Segundos depois (aviso de freeze da Intra) |
| O freeze termina e o estudante continua acima do pace | Suspenso outra vez por pace | Segundos depois (aviso de freeze da Intra) |
| Estudante entra em blackhole ou fica com a conta fechada | Deixa de ser avaliado; se estava suspenso, a suspensão é levantada | Na próxima importação de CSV (esta informação só vem no CSV) |
| O staff isenta o estudante | Suspensão por pace levantada; se houver freeze activo, refeições/eventos continuam indisponíveis | Imediatamente |
| O staff põe a regra em simulação ou desactiva-a | Todos os estudantes suspensos por essa regra são repostos | Imediatamente |

Cada uma destas mudanças fica registada no **histórico** ([secção 15](#15-consultar-estudantes-e-o-histórico)).

**A suspensão não tem duração fixa.** Dura enquanto o estudante não cumprir e é levantada automaticamente quando passa a cumprir.

**Freeze também não dá acesso a benefícios.** A diferença é o motivo: durante o freeze, o estudante não é tratado como incumpridor de pace; apenas não pode usar benefícios presenciais porque está oficialmente pausado.

---

## 11. Quem nunca é suspenso

Mesmo com uma regra activa e o prazo ultrapassado, um estudante **não** é suspenso se:

1. A sua turma (data de início do cursus) **não tem nenhuma regra activa**;
2. Pertence a **outro campus**;
3. Foi **isento** pelo staff;
4. Está em **blackhole**;
5. Tem a **conta fechada** na Intra (coluna `closed` preenchida);
6. Está em **freeze**;
7. O **sistema de pace não está activado** para ele na Intra;
8. O CheckCadete **não tem dados de pace** dele (excepto os Transcender, ver abaixo);
9. O pace dele é **igual ou inferior** ao pace máximo da regra.

Estes casos significam apenas que o estudante não é **suspenso por pace**. Se estiver em freeze, refeições e eventos continuam indisponíveis enquanto o freeze estiver activo.

> **Nota sobre o blackhole:** no SMT há casos de estudantes com `blackhole_status = blackholed` mas com a coluna `closed` vazia. O CheckCadete verifica as duas colunas, por isso também estes estudantes são correctamente ignorados.

### 11.1 Transcender: perdem sempre os benefícios

Regra da 42 Luanda: **quem conclui o Common Core (Transcender) perde os benefícios** (refeições, eventos e PlayStation), mesmo em estágio, **a não ser que o staff o isente** ([secção 12](#12-isentar-um-estudante)).

- **Como o CheckCadete os reconhece:** no CSV do SMT, um Transcender vem com `pace`, `milestone` e `deadline` **vazios**. Um estudante do CSV com os três campos vazios é tratado como Transcender.
- **Não depende de regras nem de prazos:** a suspensão acontece na importação do CSV, mesmo que a turma não tenha nenhuma regra activa ou que a regra esteja em simulação. Também não conta para o [limite de segurança](#14-o-limite-de-segurança) das regras.
- **Continuam fora:** blackhole, conta fechada, freeze (que já bloqueia por si) e estudantes isentos.
- **No relatório da regra**, aparecem em "Fora da avaliação" como "Transcender (já sem benefícios)".
- **No scanner das refeições**, aparece "Transcender sem benefícios".
- **Para manter os benefícios de um Transcender**, isente-o. A suspensão é levantada de imediato.
- **Protecção:** se num CSV **nenhum** estudante activo tiver pace (colunas exportadas vazias por engano), a importação é recusada e nada é alterado.

---

## 12. Isentar um estudante

### 12.1 Quando usar

Para casos excepcionais em que o staff decide que um estudante **não deve ser suspenso por pace**, mesmo estando acima do pace. Por exemplo:

- uma situação de saúde ou familiar acompanhada pela pedagogia;
- um freeze aprovado cuja informação ainda não chegou à CheckCadete, para evitar uma suspensão por pace indevida enquanto a equipa técnica verifica o webhook;
- um erro nos dados que está a ser corrigido na Intra.

### 12.2 Como isentar

1. Procure o estudante na **lista de estudantes** (pesquisa por login).
2. Use a acção **Isentar estudante**.
3. Escreva o **motivo**. É **obrigatório** e fica no histórico.

O efeito sobre a suspensão por pace é **imediato**: se o estudante estava suspenso por pace, essa suspensão é levantada de imediato. Se o estudante estiver em freeze conhecido pela CheckCadete, refeições e eventos continuam indisponíveis até o freeze terminar.

### 12.3 Como retirar a isenção

1. Use a mesma acção, indicando que o estudante **deixa de estar isento**.
2. Pode escrever um motivo (opcional).

O estudante é **avaliado de novo de imediato**. Se continuar acima do pace e o prazo já tiver passado, volta a ser suspenso.

### 12.4 Características da isenção

- **Não expira sozinha.** Fica activa até o staff a retirar.
- Aplica-se a **todas as regras**, incluindo regras futuras.
- Fica registada no histórico (quem isentou, quando e porquê).

---

## 13. Alterar, pausar ou desactivar uma regra

### 13.1 Alterar uma regra em simulação

Uma regra em simulação pode ser alterada à vontade: nome, datas da turma, pace máximo ou prazo. Depois de alterar, **veja de novo o relatório**.

### 13.2 Alterar uma regra activa

**Não é possível alterar directamente uma regra activa.** É uma protecção: alterar, por exemplo, o pace máximo de uma regra em vigor mudaria de repente quem é suspenso, sem ninguém ver um relatório.

Para alterar:

1. Ponha a regra **em simulação**. ⚠️ **Todos os estudantes suspensos por esta regra são repostos de imediato.**
2. Altere o que for necessário.
3. Veja o relatório.
4. **Active de novo**, confirmando o número.

Se o prazo já tiver passado, entre o passo 1 e o passo 4 os estudantes recuperam os benefícios durante alguns minutos. Faça os passos seguidos.

### 13.3 Pôr em simulação (pausa)

Use quando quiser **suspender temporariamente a aplicação** da regra, por exemplo por decisão da direcção ou porque há dúvidas sobre os dados.

- Todos os estudantes suspensos por esta regra são **repostos imediatamente**.
- A regra continua a existir e o relatório continua disponível.
- Para voltar a aplicar, é preciso **activar de novo** e confirmar o número.

### 13.4 Desactivar

Use quando a regra **deixa de fazer sentido** (por exemplo, a turma terminou o percurso ou a política mudou).

- Todos os estudantes suspensos por esta regra são **repostos imediatamente**.
- A regra volta a simulação e deixa de ser considerada.
- Pode ser **reactivada** mais tarde, mas terá de ser confirmada de novo.
- Uma regra desactivada não impede a criação de outra regra para as mesmas datas.

---

## 14. O limite de segurança

### 14.1 O problema que resolve

Imagine que, por um erro do lado da Intra, chegam de repente dados a dizer que **toda** a turma está com pace 24. Sem protecção, o CheckCadete suspenderia toda a gente.

### 14.2 Como funciona

Quando o staff activa uma regra, o CheckCadete guarda o **número confirmado** (por exemplo 114). A partir daí, essa regra **nunca suspende mais do que o número confirmado mais uma pequena margem** (por defeito **5**).

Exemplo com 114 confirmados:

- Até **119** estudantes suspensos ao mesmo tempo por essa regra: normal.
- Se os dados indicarem um 120.º, 121.º… estudante a suspender, **esses não são suspensos**, e fica registado um alerta para a equipa técnica.

Se o número diminuir (estudantes que passam a cumprir), não há problema nenhum: **repor benefícios nunca é travado**.

### 14.3 O que fazer se o limite for atingido

1. Abra o **relatório** da regra e veja se os números fazem sentido.
2. **Se os dados estiverem errados:** importe um CSV actualizado do SMT. Se o problema persistir, contacte a equipa técnica.
3. **Se os dados estiverem correctos** (por exemplo, muitos estudantes passaram para um pace mais lento):
   - ponha a regra em simulação;
   - active-a de novo com o novo número do relatório.

   Lembre-se de que pôr em simulação repõe toda a gente durante alguns minutos.

---

## 15. Consultar estudantes e o histórico

### 15.1 Lista de estudantes

Mostra o estado de cada estudante conhecido pelo CheckCadete:

- login, pace, milestone, prazo da milestone, data de início do cursus;
- se está em freeze, o estado de blackhole e o estado da conta;
- de onde vieram os dados (aviso da Intra ou CSV) e quando;
- se está isento, e porquê;
- se está **suspenso**, desde quando e porquê.

**Filtros:** apenas suspensos / apenas não suspensos, e pesquisa por login. Os suspensos aparecem primeiro.

### 15.2 Histórico (auditoria)

Cada entrada do histórico indica:

| Campo | Exemplo |
|---|---|
| Acção | Suspenso, Reposto, Isento, Isenção removida |
| Estudante | login |
| Motivo | "Pace 22 acima do limite 18 (Turma 2 – Pace 18)." |
| Pace nesse momento | 22 |
| Origem | Aviso da Intra, Importação de CSV, Verificação automática (de hora a hora), Alteração de regra, Acção manual |
| Quem | O nome do membro do staff, ou "Automático". As suspensões aplicadas no momento em que alguém activa uma regra ou importa um CSV ficam com o nome dessa pessoa. |
| Data e hora | |

Pode filtrar pelo **login** para ver o percurso de um estudante. O histórico **nunca é apagado** e serve para responder a contestações.

### 15.3 Reavaliar agora

Existe uma acção **Reavaliar todos agora**, que faz de imediato a verificação que normalmente corre de hora a hora. Normalmente **não é necessária**. Pode ser útil, por exemplo, logo a seguir ao prazo, para não esperar pelo minuto 5. Se já houver uma verificação a decorrer, a acção é recusada; basta tentar de novo passados uns instantes.

---

## 16. O que o estudante vê

### 16.1 Nas refeições

Ao ler o QR Code de um estudante suspenso, a refeição **não é registada** e aparece:

> **Benefícios suspensos por incumprimento do pace.**
> Motivo: *Pace 22 acima do limite 18 (Turma 2 – Pace 18).*

O motivo indica o pace do estudante, o limite e o nome da regra. Por isso **o nome da regra deve ser claro** para quem o lê.

Ao ler o QR Code de um estudante em freeze, a refeição também **não é registada**, mas a mensagem é diferente:

> **Benefícios indisponíveis enquanto o estudante estiver em freeze.**

Isto não significa que o estudante foi suspenso por pace. Significa apenas que, enquanto está oficialmente pausado, não usa benefícios presenciais.

### 16.2 Nos eventos

Ao tentar inscrever um estudante suspenso num evento gerido pelo CheckCadete, a inscrição é recusada com:

> *Benefícios suspensos por incumprimento do pace. O estudante não pode ser inscrito neste evento.*

Ao tentar inscrever um estudante em freeze, a inscrição é recusada com:

> *Benefícios indisponíveis enquanto o estudante estiver em freeze. O estudante não pode ser inscrito neste evento.*

### 16.3 Na aplicação

O estudante **continua a conseguir entrar** no CheckCadete. No ecrã inicial vê um aviso com a sua situação:

| Situação | O que o estudante vê |
|---|---|
| Suspenso | Aviso **vermelho**: os benefícios estão suspensos, o motivo, desde quando, e que voltam automaticamente quando cumprir o pace |
| Em freeze | Aviso de que os benefícios presenciais estão indisponíveis enquanto o freeze estiver activo |
| Acima do pace, antes do prazo (ou com a regra em simulação) | Aviso **laranja**: o pace actual, o pace exigido e a data limite para cumprir |
| Cumpre | Nada, ou uma indicação discreta de que está em dia |
| Não avaliado (sem regra, isento…) | Nada |

O aviso laranja ajuda a avisar os estudantes **antes** do prazo, sem trabalho extra do staff. O motivo de uma isenção **nunca** é mostrado ao estudante.

> Este aviso depende de a equipa de frontend o incluir na aplicação. Confirme com a equipa técnica se já está disponível.

### 16.4 O que dizer ao estudante

- A suspensão é **automática** e resulta do pace registado na Intra.
- Para recuperar os benefícios, o estudante deve **cumprir o pace definido** (por exemplo, passar para o Pace 18 na Intra).
- A reposição é **automática**: normalmente em poucos segundos, no máximo até à próxima importação de CSV pelo staff.
- Se acha que há um erro, deve falar com o staff. Se o erro for uma suspensão por pace indevida, o staff pode isentá-lo; se estiver em freeze, a equipa deve confirmar se o aviso de freeze chegou, porque os benefícios presenciais ficam indisponíveis enquanto o freeze estiver activo.

---

## 17. Suspensão por pace vs. bloqueio manual

| | **Bloqueio manual** (já existia) | **Suspensão por pace** (nova) | **Freeze** |
|---|---|---|---|
| Quem decide | Um membro do staff, estudante a estudante | O CheckCadete, segundo as regras do staff | A Intra / processo de freeze |
| Refeições | Bloqueadas | Bloqueadas | Indisponíveis enquanto durar o freeze |
| Inscrição em eventos | Bloqueada | Bloqueada | Indisponível enquanto durar o freeze |
| Entrar na aplicação | **Bloqueado** | **Permitido** | **Permitido** |
| Duração | Temporária (até uma data) ou permanente | Enquanto o estudante não cumprir | Enquanto o freeze estiver activo |
| Levantamento | Manual (botão "desbloquear") ou fim da data | Automático quando o estudante cumpre | Automático quando chega o aviso de fim do freeze |
| Histórico | — | Sim, completo | Não é registado como suspensão por pace |

**São totalmente independentes:**

- **Desbloquear** manualmente um estudante **não** levanta a suspensão por pace.
- A suspensão por pace **nunca** levanta um bloqueio manual.
- Freeze não é suspensão por pace, mas também impede refeições/eventos enquanto estiver activo.
- Um estudante pode ter mais de uma restrição ao mesmo tempo. Para recuperar os benefícios, todas têm de estar resolvidas.

> **Melhoria incluída:** até agora, quando um bloqueio manual **temporário** chegava ao fim da data, o estudante continuava sem conseguir entrar na aplicação até alguém o desbloquear à mão. Isso foi corrigido: quando a data termina, o estudante volta a conseguir entrar automaticamente.

---

## 18. Plano recomendado para o prazo da Turma 2 (5 de Novembro)

A comunicação enviada aos estudantes diz que *"os cadetes que ainda estão acima do Pace 18 terão até ao final do dia 05 de Novembro para cumprir este requisito"*.

### Agora (o mais cedo possível)

1. **Equipa técnica:** colocar o CheckCadete acessível a partir da internet e entregar ao staff os endereços e os secrets.
2. **Staff:** configurar os webhooks na Intra ([secção 5](#5-configurar-os-avisos-automáticos-da-intra-webhooks)).
3. **Staff:** importar o CSV do SMT ([secção 6](#6-importar-a-lista-de-estudantes-do-smt-ficheiro-csv)).
4. **Staff:** criar a regra (em simulação):
   - Nome: `Turma 2 – Pace 18`
   - Início do cursus: de `2025-06-09` até `2025-06-09`
   - Pace máximo: `18`
   - Prazo: `2026-11-06T00:00:00+01:00`
5. **Staff:** ver o relatório e partilhar os números com a direcção.

### Até ao prazo (por exemplo, semanalmente)

6. Importar um CSV novo e ver o relatório, para acompanhar quantos estudantes já cumprem.
7. Usar a lista do relatório para **lembrar os estudantes** que ainda não cumprem.
8. Tratar os casos especiais com **isenções**, sempre com motivo.

### Dia 5 de Novembro (à tarde ou ao fim do dia)

9. **Importar um CSV novo** do SMT.
10. Ver o relatório e confirmar com a direcção a lista final.
11. **Activar a regra**, escrevendo o número do relatório.

    Como o prazo ainda não passou, ninguém é suspenso nesse momento.

### Dia 6 de Novembro

12. A partir das **00:05**, as suspensões são aplicadas automaticamente.
13. De manhã, verificar a **lista de suspensos** e o **histórico**.
14. Garantir que quem faz a leitura dos QR Codes nas refeições sabe o que significa a mensagem e o que dizer aos estudantes ([secção 16.4](#164-o-que-dizer-ao-estudante)).

### Depois

15. Os estudantes que passarem a cumprir são **repostos automaticamente**.
16. Importar um CSV sempre que houver uma falha no servidor ou dúvidas nos dados.

> **Turma 1:** a mensagem do staff fala apenas da Turma 2. Enquanto não for criada uma regra para a Turma 1 (início do cursus em `2024-05-13`), os seus estudantes **não são afectados**. Se a direcção decidir aplicar a política também à Turma 1, basta criar uma regra para ela, com o seu próprio prazo.

---

## 19. Perguntas frequentes e resolução de problemas

**Um estudante diz que já mudou para o Pace 18, mas continua suspenso.**
1. Procure-o na lista de estudantes e veja o **pace** registado, a **origem** e a **data** dos dados.
2. Se o pace ainda for o antigo, o aviso da Intra pode não ter chegado. **Importe um CSV novo** do SMT.
3. Se o SMT também mostrar o pace antigo, a mudança ainda não está feita na Intra. O estudante deve confirmar lá.

**Um estudante em freeze foi suspenso.**
O CSV não traz informação de freeze; essa informação só chega pelo aviso de freeze da Intra. Se o aviso não chegou (por exemplo, o webhook de freeze não estava configurado nessa altura), **isente o estudante** com o motivo "Freeze aprovado" e peça à equipa técnica para verificar os avisos. Quando o freeze terminar, retire a isenção.

Importante: esta isenção evita a suspensão por pace, mas não deve ser usada para dar acesso a refeições/eventos durante o freeze. Enquanto o freeze estiver activo e for conhecido pela CheckCadete, os benefícios presenciais ficam indisponíveis.

**Um estudante em freeze pode receber refeição ou ser inscrito num evento?**
Não. O freeze impede a suspensão por pace, porque o percurso está pausado, mas também deixa os benefícios presenciais indisponíveis enquanto durar. Quando o freeze terminar, o estudante volta a ser avaliado normalmente; se continuar acima do pace e o prazo já tiver passado, será suspenso por pace.

**Um estudante que nunca usou o CheckCadete aparece na lista?**
Pode aparecer, porque os dados vêm da Intra e do SMT. A suspensão fica registada e é aplicada quando ele tentar usar um benefício.

**Um estudante com pace exactamente 18 é suspenso?**
Não. Só é suspenso quem tem pace **maior** do que o máximo da regra.

**Quanto tempo demora a reposição depois de o estudante cumprir?**
Com os webhooks configurados, normalmente **segundos**. Sem eles, até à próxima importação de CSV.

**E se o servidor do CheckCadete estiver desligado quando a Intra enviar um aviso?**
O aviso pode perder-se. Quando o servidor voltar, **importe um CSV** do SMT para pôr tudo em dia.

**Posso ter regras diferentes para turmas diferentes?**
Sim. Uma regra por turma, cada uma com o seu pace máximo e o seu prazo. As datas de início de regras activas não se podem sobrepor.

**O prazo da milestone (coluna "deadline") é usado para suspender?**
Não. É apenas informativo. O que conta é o **prazo da regra**, definido pelo staff.

**A activação da regra foi recusada com "O relatório indica agora X…".**
Os dados mudaram depois de ter visto o relatório. Abra o relatório de novo e active com o número actual.

**A regra não me deixa alterar o pace máximo.**
A regra está activa. Ponha-a em simulação, altere, veja o relatório e active de novo ([secção 13.2](#132-alterar-uma-regra-activa)).

**Não consigo criar uma regra: "As datas sobrepõem-se à regra activa…".**
Já existe uma regra activa para essas datas de início. Altere essa regra, ou desactive-a primeiro.

**O que acontece se ninguém fizer nada depois de activar a regra?**
O CheckCadete continua a funcionar sozinha: aplica as suspensões no prazo, repõe quem passa a cumprir e verifica tudo de hora a hora. Recomenda-se, mesmo assim, importar um CSV de vez em quando, sobretudo depois de falhas.

**Como sei se um estudante foi suspenso por erro?**
Veja o histórico desse estudante: mostra o pace, o motivo e a origem dos dados em cada momento. Compare com o SMT.

**Apaguei sem querer um webhook na Intra.**
Configure-o de novo com o mesmo endereço e o mesmo secret ([secção 5](#5-configurar-os-avisos-automáticos-da-intra-webhooks)). Depois importe um CSV para recuperar as alterações perdidas entretanto.

**Quem pode usar estas funcionalidades?**
Utilizadores do CheckCadete com o perfil **STAFF** ou **ADMIN**.

---

## 20. Responsabilidades: staff e equipa técnica

| Tarefa | Staff | Equipa técnica |
|---|:---:|:---:|
| Tornar o CheckCadete acessível a partir da internet (HTTPS) | | ✔ |
| Gerar os secrets e entregá-los ao staff de forma segura | | ✔ |
| Configurar os webhooks na Intra | ✔ | apoio |
| Confirmar que os avisos da Intra estão a chegar | | ✔ |
| Exportar e importar o CSV do SMT | ✔ | |
| Criar, rever, activar, pausar e desactivar regras | ✔ | |
| Isentar estudantes | ✔ | |
| Acompanhar a lista de suspensos e o histórico | ✔ | |
| Investigar alertas do limite de segurança | ✔ (relatório) | ✔ (registos técnicos) |
| Manter o servidor ligado, com a hora certa e com cópias de segurança | | ✔ |
| Comunicar com os estudantes | ✔ | |

---

## 21. Anexo: onde fazer cada acção

As acções estão disponíveis no CheckCadete para utilizadores **STAFF** e **ADMIN**. Enquanto as páginas do painel de administração para esta funcionalidade não estiverem prontas, as acções podem ser feitas na **documentação interactiva da API** do CheckCadete (`https://<endereço-da-checkcadete>/api/v1/docs`), na secção **Pace**, depois de entrar no CheckCadete com a conta de staff. Em cada acção, clique em **Try it out**, preencha os campos e clique em **Execute**.

| Acção neste manual | Nome na documentação | Campos a preencher |
|---|---|---|
| Importar CSV do SMT | `importPaceCsv` | `file`: o ficheiro CSV |
| Ver regras | `listPaceRules` | — |
| Criar regra | `createPaceRule` | `name`, `cursusStartFrom`, `cursusStartTo`, `maxPace`, `enforceFrom` |
| Ver relatório da regra | `previewPaceRule` | `ruleId`: identificador da regra (aparece na lista de regras) |
| Activar regra | `enforcePaceRule` | `ruleId` e `expectedSuspensions`: o número a confirmar do relatório |
| Pôr regra em simulação | `dryRunPaceRule` | `ruleId` |
| Alterar ou desactivar regra | `updatePaceRule` | `ruleId` e os campos a mudar; para desactivar, `active`: `false` |
| Lista de estudantes | `listPaceStudents` | Opcional: `suspended` (`true`/`false`), `search` (login), `page`, `perPage` |
| Isentar / retirar isenção | `setPaceExemption` | `statusId`: identificador do estudante (aparece na lista de estudantes), `exempt` (`true`/`false`), `reason` |
| Histórico | `listPaceAudit` | Opcional: `login`, `page`, `perPage` |
| Reavaliar todos agora | `evaluatePace` | — |

### Exemplo: criar a regra da Turma 2

```json
{
  "name": "Turma 2 – Pace 18",
  "cursusStartFrom": "2025-06-09",
  "cursusStartTo": "2025-06-09",
  "maxPace": 18,
  "enforceFrom": "2026-11-06T00:00:00+01:00"
}
```

### Exemplo: activar a regra depois de ver o relatório

```json
{
  "expectedSuspensions": 114
}
```

(Use o número que aparecer no relatório nesse momento, não este exemplo.)

### Exemplo: isentar um estudante

```json
{
  "exempt": true,
  "reason": "Situação de saúde acompanhada pela pedagogia."
}
```

---

*Em caso de dúvida sobre qualquer passo deste manual, contacte a equipa técnica do CheckCadete antes de activar ou alterar uma regra.*
