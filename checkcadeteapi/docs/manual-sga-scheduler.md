Os agendadores são tarefas que a API faz sozinha, de tempos a tempos, sem ninguém carregar em nada. O endpoint `locations/sync` é o botão "faz isso agora" para a tarefa principal.

---

## Os 5 agendadores

### 1. Ver quem está em cada máquina (a cada 2 minutos)

**O que faz:** pergunta à Intra quem está logado em cada posto do campus, como a Intra mostra no mapa dos clusters dela.

**O que muda para as pessoas:**
- No mapa da app, o cadete vê que máquinas estão **livres** e quais estão **ocupadas** (e por quem). Pode escolher um posto antes de sair de casa ou de subir ao cluster.
- O staff vê a ocupação de cada cluster em tempo real no painel e no modo TV.
- É também por aqui que o sistema **descobre os postos** que existem (`c2r5s7`...). Sem isto, o staff teria de registar as ~150 máquinas à mão.

**Sem este agendador:** o mapa só mostra se a máquina funciona, mas não se está livre. Não há descoberta automática dos postos nem alertas de postos suspeitos.

**Porquê 2 minutos:** é rápido o suficiente para o mapa parecer "ao vivo" e lento o suficiente para não abusar da Intra, que limita o número de pedidos.

---

### 2. Detetar máquinas avariadas que ninguém reportou (a cada 30 minutos)

**O que faz:** olha para o histórico de logins e procura dois comportamentos típicos de uma máquina com problema:
- **Logins muito curtos:** 3 ou mais cadetes diferentes entram e saem em menos de 3 minutos. Normalmente quer dizer que se sentaram, viram que não funcionava e foram para outra máquina **sem reportar**.
- **Máquina ignorada:** ninguém a usa há 5 dias, mas o resto do cluster está cheio. Há alguma razão para as pessoas a evitarem.

**O que muda para as pessoas:**
- Só o **staff** vê o aviso ⚠️ "posto suspeito", com o motivo. O cadete não vê nada; o posto não fica vermelho por suspeita.
- O staff vai lá ver. Se houver problema, abre um ticket. Se estiver tudo bem, carrega em **"Descartar alerta"**.

**Importância:** o staff passa a encontrar avarias **antes** de alguém se queixar. Na prática, muitos cadetes não reportam: simplesmente mudam de máquina.

**Porquê 30 minutos:** os sinais acumulam-se devagar (horas ou dias), por isso não vale a pena verificar mais vezes.

---

### 3. Fotografia de hora a hora dos clusters (todas as horas, ao minuto 5)

**O que faz:** uma vez por hora regista, para cada cluster, quantas máquinas estão a funcionar, avariadas, em manutenção e ocupadas.

**O que muda para as pessoas:** ninguém vê isto no dia-a-dia. É a matéria-prima dos relatórios para o staff e a direção:
- "Em setembro, 96% das máquinas estiveram disponíveis."
- "Às terças às 14h os clusters estão a 90%; às sextas à tarde a 30%" (o mapa de ocupação por dia e hora).

**Importância:** sem estas fotografias não há histórico. O sistema só saberia o estado **de agora**, nunca o de ontem ou do mês passado. É o que permite justificar perante a direção compras, mais máquinas ou horários.

**Porquê ao minuto 5:** para correr logo depois de uma leitura da Intra, com a ocupação fresca.

---

### 4. Fechar tickets resolvidos sem resposta (de hora a hora)

**O que faz:** quando o staff marca um problema como **resolvido**, o cadete que reportou recebe "Ficou resolvido?". Se não responder em **48 horas**, o ticket fecha sozinho.

**O que muda para as pessoas:**
- O staff não fica com tickets "pendurados" à espera de uma resposta que nunca chega.
- O cadete não é obrigado a responder, mas pode fazê-lo durante 2 dias.

**Importância:** mantém a fila do staff limpa e os relatórios corretos. Sem isto, haveria centenas de tickets eternamente "resolvidos, à espera do cadete".

---

### 5. Limpeza (todos os dias, às 3h da manhã)

**O que faz:** apaga o que já não é preciso:
- **fotos** de tickets fechados há mais de 90 dias (o ticket e o histórico ficam, só a imagem sai);
- **registos de logins** com mais de 90 dias;
- **fotografias horárias** com mais de ~13 meses.

**O que muda para as pessoas:** nada visível. Uma foto antiga de um ticket deixa de aparecer, mas o texto do que aconteceu continua lá.

**Importância:** era a tua preocupação inicial, o custo das imagens. Sem limpeza, o armazenamento no servidor da escola cresceria para sempre. Com ela, fica estável.

**Porquê às 3h:** é quando ninguém está a usar o sistema.

---

## O endpoint `POST /workstations/admin/locations/sync`

**Para que serve:** é um **botão "Atualizar agora"** para o staff. Faz de imediato o que os agendadores 1 e 2 fazem sozinhos: lê já a Intra e verifica já os postos suspeitos, em vez de esperar até 2 ou 30 minutos.

**No dia-a-dia não é preciso.** Os agendadores tratam de tudo. É útil em situações pontuais:

| Situação | Porque ajuda |
|---|---|
| **Configuração inicial** (logo após instalar) | O staff quer ver já os postos descobertos para os importar, sem esperar pelo próximo ciclo |
| **Depois de uma falha** (servidor esteve parado, Intra esteve em baixo) | Repõe o estado certo do mapa logo, sem esperar |
| **Verificar se a ligação à Intra funciona** | Se responder com erro "Intra indisponível", o staff sabe que o problema não é do CheckCadete |
| **Demonstração** (à direção, por exemplo) | Mostra o mapa atualizado no momento |

**O que devolve**, em linguagem simples:
- quantas pessoas estão logadas agora no campus;
- quantos logins novos foram registados;
- quantos logins terminaram;
- quantos postos novos ficaram suspeitos.

**Onde pôr no painel:** um botão discreto **"Sincronizar com a Intra"** no ecrã de **Configuração**, não no ecrã principal, porque é raramente necessário.

---

## Resumo

| Tarefa | Frequência | Quem beneficia | Sem ela… |
|---|---|---|---|
| Ver quem está em cada máquina | 2 min | Cadetes e staff | Mapa sem "livre/ocupado"; postos registados à mão |
| Detetar máquinas suspeitas | 30 min | Staff | Avarias não reportadas passam despercebidas |
| Fotografia horária | 1 h | Staff e direção | Relatórios sem histórico de disponibilidade e ocupação |
| Fechar resolvidos sem resposta | 1 h | Staff | Fila cheia de tickets pendurados |
| Limpeza | Diária, 3h | Escola (servidor) | Armazenamento a crescer para sempre |
| **Botão "Sincronizar agora"** | Quando o staff quiser | Staff | Esperar até 2 min (ou 30 min, para os suspeitos) pela próxima atualização |

Uma nota prática: existe a opção `WS_LOCATIONS_SYNC_ENABLED` no `.env`. Com `false`, desliga a leitura da Intra e a deteção de suspeitos. Serve para ambientes de desenvolvimento; em produção deve ficar `true`.