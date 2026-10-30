# Levantamento Técnico de Endpoints e Integrações — Projecto CheckCadete (42 Luanda)

> **Documento de Referência Técnica consolidado para a equipa pedagógica e de projectos da 42 Luanda.**  
> **Solicitado por:** Wilson Garrido (Gestor de Projectos — 42 Luanda)  
> **Data de Emissão:** 29 de Outubro de 2026  
> **Estado do Documento:** Versão 1.0 — Consolidado e Pronto para Homologação   
> **Autor:** António Teca | antonioteca@hotmail.com | +244 932 359 808

---

## 1. Enquadramento e Arquitectura do Ecossistema

O ecossistema **CheckCadete** é uma plataforma integrada de gestão da vida escolar, recursos físicos e benefícios dos estudantes da **42 Luanda**, desenhado para garantir conformidade com as regras pedagógicas da 42 Network, otimização de serviços (refeitório, eventos, helpdesk de clusters e consolas) e ponte institucional com parceiros.

O ecossistema divide-se em componentes locais e serviços satélite distribuídos:

1. **CheckCadete API (`checkcadeteapi`)**: Backend central construído em NestJS, PostgreSQL e Redis, alojado na VPS local da 42 Luanda. É a autoridade central de dados, gestão de permissões, aplicação de regras de Pace e controlo de hardware/presenças.
2. **CheckCadete Admin (`checkcadeteadmin`)**: Interface web em Next.js para o Staff, Administradores e Bocal da escola monitorizarem regras de Pace, refeições, avarias nos clusters e eventos.
3. **CheckCadete App (`checkcadeteapp`)**: Interface web progressiva (PWA) em Next.js para os cadetes consultarem o seu QR Code pessoal, reservarem refeições, reportarem avarias e acederem à fila da PlayStation.
4. **42Ping (`42ping`)**: Microsserviço satélite autónomo em Next.js alojado na infraestrutura **Vercel** (com Supabase e Redis/Upstash). Trata-se do portal público de parcerias com empresas/instituições e do formulário multi-etapas de avaliação de visitas de delegações externas. Comunica bidirecionalmente com a CheckCadete API.
5. **42 Network Intra (API v2 / v3)**: O sistema central da 42 global (`https://api.intra.42.fr`), com o qual a CheckCadete API se integra via OAuth2, consulta de utilizadores/cursos e receção de **Webhooks** de eventos de Pace e Freeze.

---

## 2. Padrões de Autenticação Utilizados

Para garantir a segurança sem partilhar credenciais sensíveis, são utilizados os seguintes mecanismos padronizados:

| Mecanismo | Descrição Técnica | Contexto de Aplicação |
|---|---|---|
| **Cookie de Sessão (`accessTokenCookie`)** | Token JWT assinado com tempo de vida curto, transmitido em cookie seguro `HttpOnly`, `SameSite=Lax`. | Comunicação entre os frontends (Admin e App) e a CheckCadete API. |
| **Cookie de Refresh (`refreshTokenCookie`)** | Token JWT de rotação de sessão para renovar o acesso sem intervenção do utilizador. | Rota `/api/v1/auth/refresh`. |
| **OAuth 2.0 (Intra 42)** | Fluxo `Authorization Code Grant` oficial com redirecionamento para `api.intra.42.fr`. | Login de estudantes e staff no CheckCadete. |
| **Bearer Secret Interno (`BearerAuth`)** | Cabeçalho `Authorization: Bearer <SECRET>` validado com token partilhado de alta entropia. | Sincronização segura entre a CheckCadete API e o 42Ping (Vercel). |
| **Assinatura de Webhook (`Header X-Secret`)** | Cabeçalho `X-Secret` configurado nas definições de Webhook da Intra v3 da 42. | Receção de eventos automáticos de Pace e Freeze da 42 Network. |
| **Token de Convite Único (URL Token)** | Hash criptográfico seguro incorporado no link de convite (`/invites/:token`). | Acesso anónimo/temporário de empresas convidadas a formulários de avaliação. |
| **Público / Livre** | Rota pública sem requisitos de cabeçalho ou cookie. | Documentação OpenAPI, healthchecks e início de fluxo OAuth. |

---

## 3. Endpoints da CheckCadete API (API Interna — VPS 42 Luanda)

Todos os endpoints abaixo têm como base o prefixo `/api/v1` e são servidos diretamente pelo backend do projecto CheckCadete.

### 3.1 Módulo: App
*Informações e estado de saúde geral da API*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1` | Obtém informações da API | API Interna | Público (Sem autenticação) |

### 3.2 Módulo: Autenticação
*Fluxo OAuth 2.0 da 42 Network, renovação de sessão e gestão de tokens*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/auth/login` | Inicia o login pelo Intra | API Interna | Público (Sem autenticação) |
| CheckCadete API | `GET` | `/api/v1/auth/admin/login` | Inicia o login do painel administrativo | API Interna | Público (Sem autenticação) |
| CheckCadete API | `GET` | `/api/v1/auth/intra/callback` | Callback OAuth do Intra | API Interna | Público (Sem autenticação) |
| CheckCadete API | `POST` | `/api/v1/auth/refresh` | Renova a sessão | API Interna | Cookie HTTP-only (JWT Refresh Token) |
| CheckCadete API | `POST` | `/api/v1/auth/logout` | Encerra a sessão actual | API Interna | Público (Sem autenticação) |
| CheckCadete API | `GET` | `/api/v1/auth/me` | Obtém o utilizador autenticado | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.3 Módulo: Utilizadores
*Gestão de estudantes, bloqueios manuais, QR Codes e geração de credenciais em PDF*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/users/me/block-status` | Estado de bloqueio do utilizador autenticado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/users/photo-proxy` | Foto de perfil da Intra | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/users/me/qr` | QR Code do utilizador autenticado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/users/{userId}/block` | Bloquear estudante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/users/{userId}/unblock` | Desbloquear estudante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/users/courses/{cursusId}/students` | Listar estudantes de um curso | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/users/courses/{cursusId}/students/find` | Pesquisar estudante por login | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/users/courses/{cursusName}/{cursusId}/students/qr-pdf` | Gerar PDF dos QR Codes dos estudantes | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.4 Módulo: Notificações
*Central de notificações in-app para cadetes e equipa pedagógica*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/notifications` | As minhas notificações | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/notifications/unread-count` | Nº de notificações por ler | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/notifications/stream` | Notificações novas em tempo real (SSE) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/notifications/read-all` | Marcar todas como lidas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/notifications/settings` | As minhas preferências | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PUT` | `/api/v1/notifications/settings` | Alterar as minhas preferências | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/notifications/push/public-key` | Chave pública VAPID | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/notifications/push/subscriptions` | Registar este dispositivo | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/notifications/push/subscriptions/remove` | Remover este dispositivo | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/notifications/push/test` | Enviar um push de teste para os meus dispositivos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/notifications/{notificationId}/read` | Marcar como lida | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.5 Módulo: Controlo de acesso
*Gestão de permissões de staff e níveis de acesso granular por módulo*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/access/catalog` | Áreas do painel e níveis disponíveis (VIEW/MANAGE) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/access/staff` | Lista o staff com acesso ao painel e as respectivas permissões | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/access/users/{login}` | Acesso de um utilizador pelo login | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PUT` | `/api/v1/access/users/{login}/permissions` | Substitui as permissões de um STAFF | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/access/users/{login}/role` | Promove a ADMIN (acesso total) ou despromove a STAFF | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/access/audit` | Histórico de alterações de acesso | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.6 Módulo: Eventos
*Eventos oficiais sincronizados do Intra da 42 Network, subscrições e comentários*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/events` | Lista de eventos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/events/{eventId}/rating` | Avalia um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/events/{eventId}/rating` | Consulta a avaliação de um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/events/{eventId}/comments` | Comenta um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/events/{eventId}/comments` | Lista os comentários de um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/events/{eventId}/my-rating` | Consulta a minha avaliação do evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/events/{eventId}/my-comment` | Consulta o meu comentário do evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/events/{eventId}/users` | Lista estudantes de um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/events/{eventId}/attendance/check-in` | Regista o check-in de um estudante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/events/{eventId}/attendance/check-out` | Regista o checkout de um estudante | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.7 Módulo: Refeições
*Gestão de turnos de refeição, reservas e controlo de consumo diário*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/meals` | Criar refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/meals` | Listar refeições | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/meals/{id}` | Obter uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/meals/{id}` | Actualizar refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/meals/{id}` | Remover refeição | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.8 Módulo: Refeições - Recepção
*Posto de leitura de QR Code para validação de entrada no refeitório*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/meals/{mealId}/receptions` | Registar estudante como tendo recebido uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/meals/{mealId}/receptions` | Listar estudantes que receberam uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.9 Módulo: Refeições - Avaliações
*Sistema de feedback e avaliação da qualidade das refeições pelos cadetes*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/meals/{mealId}/reviews` | Avaliar e comentar uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/meals/{mealId}/reviews` | Consultar avaliações e comentários de uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/meals/{mealId}/reviews/me` | Consultar a minha avaliação de uma refeição | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.10 Módulo: Pace
*Módulo de cumprimento de Pace: regras automáticas, simulações, isenções e auditoria*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/pace-compliance/me` | Situação de pace do utilizador autenticado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/pace-compliance/rules` | Listar regras de pace | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/pace-compliance/rules` | Criar regra de pace para uma turma | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/pace-compliance/rules/{ruleId}` | Alterar ou desactivar uma regra de pace | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/pace-compliance/rules/{ruleId}/preview` | Relatório da regra (simulação) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/pace-compliance/rules/{ruleId}/enforce` | Activar a regra (aplicar suspensões) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/pace-compliance/rules/{ruleId}/dry-run` | Voltar a regra à simulação | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/pace-compliance/evaluate` | Reavaliar todos os estudantes agora | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/pace-compliance/import` | Importar o CSV do Student Management Tool | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/pace-compliance/students` | Listar o estado de pace dos estudantes | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/pace-compliance/students/{statusId}/exemption` | Isentar (ou deixar de isentar) um estudante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/pace-compliance/audit` | Histórico de suspensões e isenções | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.11 Módulo: Cursos
*Sincronização e listagem dos cursos oficiais da 42 Luanda (Cursus)*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/courses` | Listar cursos | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.12 Módulo: Eventos Geridos
*Gestão de eventos locais (workshops, palestras, hackathons organizados pela escola)*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/managed-events` | Criar evento gerido | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events` | Listar eventos geridos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{id}` | Obter evento gerido | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/managed-events/{id}` | Actualizar evento gerido | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/managed-events/{id}` | Eliminar evento gerido | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.13 Módulo: Participantes de Eventos
*Registo e credenciação de participantes externos e internos em eventos*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/participants/template` | Baixar template CSV para importação de participantes externos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/participants/import` | Importar participantes externos através de CSV | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/participants` | Adicionar participante ao evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/participants` | Listar participantes do evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/participants/{participantId}` | Obter participante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/managed-events/{eventId}/participants/{participantId}` | Actualizar participante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/managed-events/{eventId}/participants/{participantId}` | Remover participante | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/participants/{participantId}/qr` | Gerar QR Code do participante | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.14 Módulo: Eventos Geridos - Presenças
*Registo de check-in / check-out de presenças em eventos geridos via QR Code*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/attendance/checkin` | Registar presença de um participante através do QR Code. | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/attendance/checkout` | Registrar saída de um participante através do QR Code. | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/attendance` | Obter lista de presenças de um evento gerido. | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/attendance/summary` | Obter resumo de presenças de um evento gerido. | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.15 Módulo: Eventos Geridos - Convites
*Geração de bilhetes e convites em PDF com QR Code criptográfico*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/invites/{participantId}/pdf` | Gerar PDF do convite de participação de um participante. | API Interna | Público (Sem autenticação) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/invites/pdf` | Gerar PDF com todos os convites do evento | API Interna | Público (Sem autenticação) |

### 3.16 Módulo: Convites de Feedback
*Emissão de convites de avaliação de visitas e eventos integrados com o 42Ping*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/participants/{participantId}/feedback-invite` | Enviar convite de avaliação da visita | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/managed-events/{eventId}/feedback-invites/bulk` | Enviar convites de avaliação da visita em massa | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/managed-events/{eventId}/feedback-invites` | Listar estado dos convites de avaliação da visita | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.17 Módulo: Avaliações de visitas
*Sincronização e consumo das respostas dos formulários preenchidos no 42Ping*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/visit-feedback` | Obter todas as avaliações de visitas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/visit-feedback/summary` | Obter resumo das avaliações de visitas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/visit-feedback/export` | Exportar avaliações de visitas (CSV) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/visit-feedback/sync` | Sincronizar avaliações do 42Ping agora | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/visit-feedback/{id}` | Obter uma avaliação de visita pelo ID | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/visit-feedback/{id}` | Remover uma avaliação de visita pelo ID | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.18 Módulo: Relatórios
*Dashboards analíticos de assiduidade, refeições, adesão e métricas da escola*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/reports/events` | Relatório de participação em eventos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/events/{eventId}/attendees` | Lista nominal de participantes de um evento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/meals` | Relatório de consumo de refeições | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/meals/timeline` | Série temporal de consumo de refeições | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/meals/ratings` | Ranking e distribuição de avaliações de refeições | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/meals/recipients` | Estudantes que receberam refeições no período | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/reports/meals/receptions` | Detalhe das refeições recebidas no período | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.19 Módulo: PlayStation
*Espaço de lazer dos estudantes: catálogo de jogos, marcação de sessões e filas*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/playstation/rules` | Regras de utilização em vigor | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/games` | Catálogo de jogos aprovados (Art. 6.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/availability` | Disponibilidade de um dia | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/me/eligibility` | Os meus critérios de acesso (Art. 3.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/me/reservations` | As minhas reservas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/reservations` | Requisitar a PlayStation (Art. 5.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/reservations/{reservationId}/cancel` | Cancelar a minha reserva (antes do início) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/reports` | Fazer uma denúncia (Art. 8.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/me/reports` | As minhas denúncias (não anónimas) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/me/sanctions` | As minhas medidas disciplinares | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.20 Módulo: PlayStation (staff)
*Administração do espaço de jogos: consolas, comandos, limites de tempo e sanções*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/playstation/admin/dashboard` | Visão do dia | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/reservations` | Listar reservas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/reservations/{reservationId}` | Detalhe de uma reserva | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/reservations/{reservationId}/check-out` | Entregar a consola (levantamento na recepção) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/reservations/{reservationId}/return` | Registar a devolução (Art. 4.º-h) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/reservations/{reservationId}/extend` | Prolongar a sessão (sem lista de espera — Art. 4.º-f) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/reservations/{reservationId}/cancel` | Cancelar uma reserva | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/reservations/{reservationId}/no-show` | Marcar falta (consola não levantada) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/students/{login}/eligibility` | Critérios de acesso de um cadete | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/students/{login}/override` | Excepção à elegibilidade de um cadete | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PUT` | `/api/v1/playstation/admin/students/{login}/override` | Definir excepção (ALLOW / DENY) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/playstation/admin/students/{login}/override` | Remover excepção | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/students/{login}/intra-projects` | Projectos de um cadete na Intra | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/intra/cursus-projects` | Projectos do cursus na Intra | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/consoles` | Listar consolas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/consoles` | Adicionar consola | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/playstation/admin/consoles/{consoleId}` | Alterar ou desactivar consola | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/games` | Listar jogos (incluindo inactivos) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/games` | Aprovar jogo (Art. 6.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/playstation/admin/games/{gameId}` | Alterar ou retirar jogo do catálogo | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/blackouts` | Períodos bloqueados (actuais e futuros) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/blackouts` | Bloquear um período (exames, avaliações, eventos — Art. 4.º-e) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `DELETE` | `/api/v1/playstation/admin/blackouts/{blackoutId}` | Remover período bloqueado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/reports` | Denúncias (Art. 8.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/playstation/admin/reports/{reportId}` | Actualizar o estado de uma denúncia | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/sanctions` | Medidas disciplinares (Art. 9.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/sanctions` | Registar medida disciplinar | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/sanctions/{sanctionId}/revoke` | Revogar medida disciplinar | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/incidents` | Incidentes e danos (Art. 7.º) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/playstation/admin/incidents` | Registar incidente | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/playstation/admin/incidents/{incidentId}` | Actualizar incidente | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/settings` | Configuração | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/playstation/admin/settings` | Alterar configuração (apenas ADMIN) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/playstation/admin/audit` | Histórico de acções | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.21 Módulo: Postos e Helpdesk (relatórios)
*Métricas de disponibilidade de postos, MTTR e relatórios de avarias*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/summary` | Indicadores principais | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/timeline` | Tickets criados e resolvidos por dia | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/categories` | Tipos de avaria | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/top-workstations` | Postos com mais problemas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/clusters` | Comparação entre clusters | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/staff` | Trabalho do staff | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/backlog` | Tickets em aberto agora | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/availability` | Disponibilidade e ocupação por dia | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/occupancy-heatmap` | Ocupação por dia da semana e hora | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/reports/tickets.csv` | Exportar tickets (CSV) | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.22 Módulo: Postos e Helpdesk (staff)
*Triagem, atribuição de técnicos e resolução de avarias nos postos de trabalho*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/workstations/admin/overview` | Resumo para o painel | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/clusters` | Clusters (inclui desactivados) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/clusters` | Criar cluster | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/workstations/admin/clusters/{clusterId}` | Editar cluster (nome, zona, ordem, layout, activo) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/workstations` | Postos (com QR Code e tickets activos) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/workstations` | Registar um posto | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/workstations/bulk` | Registar os postos de um cluster de uma vez | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/workstations/{workstationId}` | Posto (dados completos) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/workstations/admin/workstations/{workstationId}` | Editar posto | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PUT` | `/api/v1/workstations/admin/workstations/{workstationId}/maintenance` | Pôr ou retirar de manutenção | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/workstations/{workstationId}/qr` | Gerar um novo QR Code (invalida o anterior) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/workstations/{workstationId}/history` | Ficha do posto | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/workstations/{workstationId}/sessions` | Sessões recentes do posto | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/workstations/{workstationId}/suspect/dismiss` | Descartar o alerta de posto suspeito | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/discovered-hosts` | Hosts vistos na Intra ainda sem posto registado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/clusters/{clusterId}/import-discovered` | Importar os postos descobertos de um cluster | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/locations/sync` | Sincronizar já as sessões da Intra | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/tickets` | Fila de atendimento | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/admin/tickets/{ticketId}` | Detalhe do ticket | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `PATCH` | `/api/v1/workstations/admin/tickets/{ticketId}/status` | Mudar o estado do ticket | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/tickets/{ticketId}/assign` | Atribuir responsável | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/admin/tickets/{ticketId}/comments` | Comentar | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.23 Módulo: Postos e Helpdesk
*Reporte de avarias em computadores dos clusters pelos cadetes e streaming SSE*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/workstations/catalog` | Categorias e subcategorias de problemas | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/clusters` | Clusters com o número de postos por estado | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/clusters/{clusterId}/map` | Mapa de um cluster | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/stream` | Actualizações em tempo real (SSE) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/qr/{qrToken}` | Posto pelo QR Code colado no monitor | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/me/tickets` | Os meus reportes | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/tickets/{ticketId}` | Detalhe de um reporte meu ou que confirmei | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/tickets/{ticketId}/confirm` | Também me aconteceu (+1) | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/tickets/{ticketId}/verify` | Confirmar a reparação | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `GET` | `/api/v1/workstations/{workstationId}` | Posto e problemas activos | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/workstations/{workstationId}/tickets` | Reportar um problema num posto | API Interna | Cookie HTTP-only (JWT Access Token) |

### 3.24 Endpoints Complementares e de Manutenção
*Rotas de compatibilidade e operações directas de envio de notificações.*

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `GET` | `/api/v1/events/deprecated/:eventId/comments` | Consulta de comentários legados de eventos para preservação de histórico | API Interna | Cookie HTTP-only (JWT Access Token) |
| CheckCadete API | `POST` | `/api/v1/managed-events/:eventId/invites/:participantId/email` | Disparo de convite de participação em evento gerido por email com anexo de bilhete e QR Code | API Interna | Cookie HTTP-only (Staff/Admin) |

---

## 4. Endpoints de Webhooks da 42 Network (Pace & Freeze)

> **Nota de Operação Técnica Importante:**
> Estes endpoints foram desenhados especificamente para serem configurados na plataforma **Intra v3 da 42 Network** (*Student Management → Webhooks*).
> **Estado actual:** Os endpoints encontram-se implementados, testados e protegidos por assinatura `X-Secret`. O registo na plataforma Intra da 42 ocorrerá assim que a VPS da escola dispuser de um domínio público com certificado SSL (HTTPS) válido, requisito obrigatório da 42 global para envio de payloads de webhooks.

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| CheckCadete API | `POST` | `/api/v1/webhooks/42/pace` | Recebe notificações em tempo real de alteração de Pace dos estudantes da 42 Luanda enviadas pelo Intra v3 | API da 42 Network (Webhook) | Header `X-Secret` (Assinatura configurada no Intra) |
| CheckCadete API | `POST` | `/api/v1/webhooks/42/freeze-user` | Recebe eventos de congelamento (Freeze) ou descongelamento individual de estudantes a partir do Intra v3 | API da 42 Network (Webhook) | Header `X-Secret` (Assinatura configurada no Intra) |
| CheckCadete API | `POST` | `/api/v1/webhooks/42/freeze` | Recebe eventos globais ou institucionais de congelamento de estudos a partir do Intra v3 | API da 42 Network (Webhook) | Header `X-Secret` (Assinatura configurada no Intra) |

---

## 5. Microsserviço 42Ping (Alojado na Vercel)

O **42Ping** é um serviço satélite alojado fora da VPS da escola (na infraestrutura cloud da **Vercel** com persistência em Supabase e cache Redis/Upstash). Ele responde pelo portal institucional de parcerias da 42 Luanda e pelo ciclo de recolha de feedback de visitas de organizações externas. O **CheckCadete API** consome os seus endpoints internos de sincronização de forma bidirecional.

### 5.1 Endpoints Internos do 42Ping (Consumidos pelo CheckCadete API)

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| 42Ping (Vercel) | `POST` | `/api/internal/feedback-invites` | Cria ou renova um convite de feedback para participantes de visitas institucionais e dispara o email de convite com link assinado | Serviço Externo (42Ping) | Bearer Token (`PING_SYNC_SECRET`) |
| 42Ping (Vercel) | `GET` | `/api/internal/visit-feedbacks/pending` | Devolve a lista paginada de avaliações submetidas pelas empresas na Vercel que ainda aguardam sincronização com a base de dados da escola | Serviço Externo (42Ping) | Bearer Token (`PING_SYNC_SECRET`) |
| 42Ping (Vercel) | `POST` | `/api/internal/visit-feedbacks/:id/sync` | Marca uma avaliação específica como sincronizada no Supabase do 42Ping após ter sido guardada com sucesso no CheckCadete | Serviço Externo (42Ping) | Bearer Token (`PING_SYNC_SECRET`) |

### 5.2 Endpoints Públicos e de Frontend do 42Ping

| Nome do Projecto | Método | Endpoint (Rota) | Finalidade | Origem da API | Autenticação |
|---|---|---|---|---|---|
| 42Ping (Vercel) | `GET` | `/api/docs` | Especificação Swagger / OpenAPI interactiva dos endpoints internos do 42Ping | Serviço Externo (42Ping) | Público (Sem autenticação) |
| 42Ping (Vercel) | `GET` | `/api/visit-feedback/invites/:token` | Valida o token do convite e devolve os dados da visita (empresa, participante e evento) para pré-preenchimento do formulário | Serviço Externo (42Ping) | Token de Convite Único (no URL) |
| 42Ping (Vercel) | `POST` | `/api/visit-feedback/invites/:token` | Submete a avaliação multi-etapas preenchida pelo representante da empresa após a visita à 42 Luanda | Serviço Externo (42Ping) | Token de Convite Único (no URL) |

---

## 6. Endpoints Utilizados Indirectamente (Integrações com a 42 Network)

Para sincronizar dados oficiais, perfis de estudantes e eventos sem duplicar fontes de verdade, o **CheckCadete API** efectua chamadas indirectas aos seguintes endpoints oficiais da **42 Network** (`https://api.intra.42.fr`):

| Serviço Alvo | Método | Endpoint / Rota Externa | Finalidade da Integração | Origem | Mecanismo de Autenticação |
|---|---|---|---|---|---|
| **42 Intra OAuth** | `POST` | `/oauth/token` | Troca de `authorization_code` por token de acesso e renovação via `refresh_token` dos utilizadores | API da 42 Network | Credenciais OAuth2 Client ID & Secret |
| **42 Intra API v2** | `GET` | `/v2/me` | Obtenção do perfil, papéis (estudante/staff), login e dados básicos do utilizador autenticado | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/campus/{campus_id}/events` | Obtenção dos eventos do campus da 42 Luanda para visualização por Staff | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/campus/{campus_id}/cursus/{cursus_id}/events` | Obtenção dos eventos curriculares filtrados para os cadetes | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/events/{eventId}` | Detalhes em profundidade de um evento curricular oficial da escola | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/events/{eventId}/users` | Lista de estudantes registados no Intra como participantes de um evento | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/cursus` | Listagem dos cursus ativos na escola (42cursus, c-piscine, reloaded, etc.) | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/cursus/{cursusId}/cursus_users` | Listagem e sincronização de cadetes matriculados no campus 68 (Luanda) | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra API v2** | `GET` | `/v2/users/{login}` | Consulta de perfil pedagógico e detalhes de um estudante específico por login | API da 42 Network | Bearer Token (User Access Token) |
| **42 Intra CDN** | `GET` | `https://cdn.intra.42.fr/...` | Obtenção de fotografias oficiais dos cadetes através de proxy seguro do backend | API da 42 Network | Bearer Token (Encaminhado pelo Backend) |

---

## 7. Quadro Resumo de Métricas

| Categoria de Endpoints | Quantidade Identificada | Localização / Hospedagem |
|---|---|---|
| **Endpoints da API Interna (CheckCadete API)** | 189 endpoints | VPS da 42 Luanda (Docker / NestJS) |
| **Endpoints de Webhook da 42 Network** | 3 endpoints | VPS da 42 Luanda (Aguardando domínio público) |
| **Endpoints do Microsserviço 42Ping** | 6 endpoints | Infraestrutura Serverless Vercel |
| **Endpoints Externos Consumidos (42 Network)** | 10 endpoints | Infraestrutura Central 42 Network (Paris) |
| **Total Geral de Rotas Mapeadas** | **208 rotas e integrações** | **Ecossistema Completo 42 Luanda** |

---

*Documento gerado e validado com base no contrato oficial de API (`docs-json.json`), no código fonte do backend CheckCadete e no repositório 42Ping.*