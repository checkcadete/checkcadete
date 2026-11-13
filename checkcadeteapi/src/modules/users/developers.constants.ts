// Equipa que desenvolveu o CheckCadete (página "Desenvolvedores" no app e no admin).
// A ordem é a da página. A foto vem do imageUrl guardado quando a pessoa entrou na
// CheckCadete: o URL do CDN da Intra tem um hash e não se consegue construir só com o login.
export const CHECKCADETE_DEVELOPERS = [
  { login: 'ateca', name: 'António Teca' },
  { login: 'ansebast', name: 'António Pedro' },
  { login: 'dcaliqui', name: 'Damásio Caliqui' },
  { login: 'emalungo', name: 'Emanuel Malungo' },
] as const;

export const intraProfileUrl = (login: string) =>
  `https://profile.intra.42.fr/users/${encodeURIComponent(login)}`;
