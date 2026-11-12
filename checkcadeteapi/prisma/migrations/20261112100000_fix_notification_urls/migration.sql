-- Os links das notificações apontavam para rotas que não existem nos frontends
-- (a app está em /cadet/... e o painel em /backoffice/...). As notificações novas já usam
-- os caminhos de src/modules/notifications/frontend-routes.ts; esta migração corrige as que já
-- estão guardadas, para o sino 🔔 abrir a página certa. Só mexe em caminhos antigos conhecidos.

-- App dos cadetes
UPDATE "Notification"
SET "url" = regexp_replace("url", '^/postos/reportes/([^/?#]+)$', '/cadet/helpdesk?ticket=\1')
WHERE "app" = 'APP' AND "url" ~ '^/postos/reportes/[^/?#]+$';

UPDATE "Notification" SET "url" = '/cadet/playstation?tab=reservations'
WHERE "app" = 'APP' AND "url" = '/playstation/reservations';

UPDATE "Notification" SET "url" = '/cadet/playstation?tab=eligibility'
WHERE "app" = 'APP' AND "url" = '/playstation/eligibility';

UPDATE "Notification" SET "url" = '/cadet/playstation?tab=rules'
WHERE "app" = 'APP' AND "url" IN ('/playstation/sanctions', '/playstation/reports');

UPDATE "Notification" SET "url" = '/cadet'
WHERE "app" = 'APP' AND "url" = '/';

-- Painel do staff
UPDATE "Notification"
SET "url" = regexp_replace("url", '^/postos/tickets/([^/?#]+)$', '/backoffice/postos?tab=helpdesk&ticket=\1')
WHERE "app" = 'ADMIN' AND "url" ~ '^/postos/tickets/[^/?#]+$';

UPDATE "Notification" SET "url" = '/backoffice/postos?tab=helpdesk'
WHERE "app" = 'ADMIN' AND "url" = '/postos/tickets';

UPDATE "Notification" SET "url" = '/backoffice/postos?tab=inventario&suspect=true'
WHERE "app" = 'ADMIN' AND "url" = '/postos/lista?suspect=true';

UPDATE "Notification" SET "url" = '/backoffice/playstation/denuncias'
WHERE "app" = 'ADMIN' AND "url" = '/playstation/admin/reports';

UPDATE "Notification"
SET "url" = regexp_replace("url", '^/pace/rules/([^/?#]+)$', '/backoffice/pace/regras/\1')
WHERE "app" = 'ADMIN' AND "url" ~ '^/pace/rules/[^/?#]+$';
