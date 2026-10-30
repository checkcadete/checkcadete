-- Prefixo dos hosts na Intra de cada cluster da 42 Luanda (c1r5s7 → Angola Norte, ...).
-- Sem ele, os postos descobertos não podem ser importados.
-- Só preenche clusters ainda sem prefixo, e só se o prefixo não estiver já noutro cluster:
-- não altera o que o staff já tenha configurado.
UPDATE "WsCluster" c
SET "hostPrefix" = p."hostPrefix", "updatedAt" = CURRENT_TIMESTAMP
FROM (
    VALUES
        ('ws_cluster_angola_norte', 'c1'),
        ('ws_cluster_angola_sul', 'c2'),
        ('ws_cluster_luanda', 'c3'),
        ('ws_cluster_baia_de_luanda', 'c4')
) AS p("id", "hostPrefix")
WHERE c."id" = p."id"
  AND c."hostPrefix" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "WsCluster" o WHERE o."hostPrefix" = p."hostPrefix");
