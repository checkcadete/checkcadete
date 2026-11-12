// Caminhos dos frontends usados nas notificações (sino 🔔, Web Push e links do Slack).
// Têm de corresponder às rotas reais:
//   - APP (checkcadeteapp):     src/app/cadet/...
//   - ADMIN (checkcadeteadmin): src/app/backoffice/...
// Os parâmetros (?tab=, ?ticket=) são lidos pelas próprias páginas para abrir o separador ou o detalhe certo.

export const APP_ROUTES = {
    home: '/cadet',
    meals: '/cadet/meals',
    helpdeskTicket: (ticketId: string) => `/cadet/helpdesk?ticket=${encodeURIComponent(ticketId)}`,
    psReservations: '/cadet/playstation?tab=reservations',
    psEligibility: '/cadet/playstation?tab=eligibility',
    psRules: '/cadet/playstation?tab=rules', // Inclui as denúncias e as medidas disciplinares do cadete
} as const;

export const ADMIN_ROUTES = {
    meal: (mealId: string) => `/backoffice/refeicoes/${encodeURIComponent(mealId)}`,
    wsTickets: '/backoffice/postos?tab=helpdesk',
    wsTicket: (ticketId: string) => `/backoffice/postos?tab=helpdesk&ticket=${encodeURIComponent(ticketId)}`,
    wsSuspects: '/backoffice/postos?tab=inventario&suspect=true',
    psReports: '/backoffice/playstation/denuncias',
    paceRule: (ruleId: string) => `/backoffice/pace/regras/${encodeURIComponent(ruleId)}`,
} as const;
