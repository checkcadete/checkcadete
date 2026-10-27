## A Arquitetura das 3 Camadas de Cache

[ Browser / App ] ──(1)──> [ Next.js Server ] ──(2)──> [ NestJS / Redis ] ──(3)──> [ Base de Dados ]
 TanStack Query               Fetch Cache                 HttpCacheInterceptor
  (Cache de Estado)          (Cache de Render)               (Cache de Dados)

## 1. Camada do Cliente: TanStack Query (Browser / App)

* O papel dele: Evitar requisições desnecessárias enquanto o utilizador navega entre páginas na mesma sessão. Se o utilizador clicar em "Cursos", voltar ao "Perfil" e regressar a "Cursos" em menos de 1 minuto, o TanStack Query mostra o dado instantaneamente sem sequer contactar o Next.js.
* Configuração recomendada:
* staleTime: 30 segundos a 1 minuto. (O tempo que o dado é considerado "fresco" no ecrã).
   * gcTime (antigo cacheTime): 5 minutos. (O tempo que o dado fica em memória antes de ser limpo se o utilizador não o estiver a ver).

## 2. Camada de Renderização: Next.js Fetch Cache (App Router Server)

* O papel dele: Se estiver a usar Server Components (RSC) no Next.js, o servidor do Next.js faz os pedidos ao backend. Esta camada serve para que, se 100 utilizadores acederem à página ao mesmo tempo, o Next.js não faça 100 pedidos ao seu NestJS. Ele guarda o HTML/JSON renderizado no servidor.
* Configuração recomendada: Use o revalidate (ISR - Incremental Static Regeneration). O tempo deve ser igual ou ligeiramente menor que o do Redis.
* Tempo: 2 a 5 minutos.
   * No Next.js (Server Component): fetch('.../api/v1/courses', { next: { revalidate: 300 } }).

## 3. Camada do Backend: NestJS + Redis

* O papel dele: É a sua última linha de defesa para proteger a base de dados (PostgreSQL/MySQL) de queries pesadas. Se o cache do Next.js expirar e ele pedir dados ao NestJS, o Redis entrega o JSON instantaneamente sem sobrecarregar a base de dados.
* Configuração recomendada: O seu TTL atual de 5 minutos (300000 ms) é excelente.

------------------------------
## A Regra de Ouro dos Tempos (TTL)
Para evitar o efeito de "dados fantasmas" (onde o dado muda na base de dados mas demora 15 minutos a aparecer para o utilizador), os tempos devem ir diminuindo à medida que se aproximam do utilizador:

Redis (5 min)} >= Next.js Cache (5 min) > TanStack Query (30 seg - 1 min)

## Como isto funciona na prática? (Fluxo de uma Requisição)

   1. Primeiro Acesso: O utilizador entra na página. O TanStack Query não tem o dado, então pede ao Next.js. O Next.js não tem em cache, pede ao NestJS. O NestJS não tem no Redis, faz a query à Base de Dados, guarda no Redis e devolve. O Next.js guarda no seu cache e o TanStack Query guarda no browser.
   2. Navegação (Após 10 segundos): O utilizador muda de aba e volta. O TanStack Query resolve imediatamente (staleTime ainda ativo). Zero pedidos ao servidor.
   3. Fim do StaleTime (Após 1 minuto): O utilizador atualiza a página. O TanStack Query pede ao Next.js. O Next.js ainda tem o cache válido (dentro dos 5 min), devolve o dado imediatamente. Zero pedidos ao NestJS.
   4. Fim do Cache do Next.js (Após 6 minutos): O Next.js revalida e pede ao NestJS. Se o cache do Redis já tiver expirado também, o NestJS bate na base de dados e o ciclo recomeça, atualizando todas as camadas.

------------------------------
## Quando e como invalidar o cache? (Mutações)
O maior perigo deste cenário é quando o utilizador faz uma alteração (ex: compra um curso). Se não limpar os caches, ele vai achar que a compra falhou.

* No Frontend: Sempre que fizer um useMutation no [TanStack Query](https://tanstack.com/query/latest) para atualizar dados, use o queryClient.invalidateQueries({ queryKey: ['courses'] }). Isto força o browser a deitar fora o cache antigo e pedir dados novos ao Next.js.
* No Next.js: Use revalidateTag('courses') ou revalidatePath('/courses') dentro da sua Server Action de atualização para limpar o cache do servidor do Next.js imediatamente.
* No NestJS/Redis: Use interceptores ou eventos para dar um redis.del('courses') quando um curso for alterado.

