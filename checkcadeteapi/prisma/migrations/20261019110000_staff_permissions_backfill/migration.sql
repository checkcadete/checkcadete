-- Fase 2 do controlo de acesso: os endpoints do painel passam a exigir permissões por área.
-- Para ninguém perder acesso, cada conta STAFF existente recebe o que já podia fazer:
-- tudo em MANAGE, excepto as Avaliações de visitas (sincronizar e apagar eram só para ADMIN).
-- As contas STAFF criadas depois desta migração começam sem permissões.
INSERT INTO "UserPermission" ("userId", "area", "level", "createdAt", "updatedAt")
SELECT u."id", a."area"::"StaffArea", a."level"::"AccessLevel", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "User" u
CROSS JOIN (
    VALUES
        ('STUDENTS', 'MANAGE'),
        ('MEALS', 'MANAGE'),
        ('EVENTS', 'MANAGE'),
        ('MANAGED_EVENTS', 'MANAGE'),
        ('PACE', 'MANAGE'),
        ('PLAYSTATION', 'MANAGE'),
        ('WORKSTATIONS', 'MANAGE'),
        ('VISIT_FEEDBACK', 'VIEW'),
        ('REPORTS', 'VIEW')
) AS a("area", "level")
WHERE u."role" = 'STAFF'
ON CONFLICT ("userId", "area") DO NOTHING;
