Defina o papel de Especialista em Arquitetura NestJS e OpenAPI/Swagger.

O meu objetivo é preparar todos os Controllers e DTOs da minha API NestJS para que a equipa de Frontend consiga gerar o cliente da API (SDK/Interfaces TypeScript) de forma 100% automática e com tipagem forte (Type Safety), utilizando ferramentas como Orval ou OpenAPI Generator.

Preciso que analises o código que te vou fornecer e apliques as seguintes regras estritas de refatoração:

### 1. REGRAS PARA CONTROLLERS:
- **operationId obrigatório:** Adiciona um `operationId` único, descritivo e em camelCase dentro do decorator `@ApiOperation()` de cada endpoint (ex: `operationId: 'findStudentByLogin'`). Evita prefixar com o nome do controller.
- **Tipagem em Respostas de Sucesso:** Substitui qualquer resposta de sucesso que use exemplos crus (`schema: { example: ... }`) por DTOs de resposta reais no campo `type` do `@ApiOkResponse` ou `@ApiCreatedResponse`. O frontend precisa de modelos estruturados, não de texto simples.
- **Parâmetros de URL e Query:** Garanta que todos os `@Param()` têm o respetivo `@ApiParam()` e que todas as queries complexas utilizam DTOs dedicados (com `@Query() query: MeuDto`) em vez de tipos primitivos soltos, para evitar falhas com filtros de segurança/whitelist.

### 2. REGRAS PARA DTOs (Request e Response):
- **Decorators do Swagger:** Todas as propriedades públicas devem ter obrigatoriamente o decorator `@ApiProperty()` ou `@ApiPropertyOptional()`. Se a propriedade não tiver o decorator, o gerador do frontend irá ignorá-la.
- **Exemplos Reais:** Adiciona sempre a propriedade `example` com dados fictícios plausíveis dentro de cada `@ApiProperty()`.
- **Campos Opcionais e Nulos:** 
  - Se um campo for opcional no TypeScript (`?`), usa `@ApiPropertyOptional()`.
  - Se um campo puder ser nulo na base de dados (ex: `string | null`), adiciona explicitamente `nullable: true` nas opções do `@ApiProperty()`.
- **Casamento com Class-Validator:** Garanta que os decorators do `class-validator` (como `@IsString()`, `@IsOptional()`) correspondem exatamente à documentação do Swagger.

---

### FORMATO DE SAÍDA ESPERADO:
Fornece apenas o código refatorado e pronto a copiar (Controller e DTOs respetivos). Mantém a lógica de negócio intacta e preserva os Guards, Interceptors e decotadores personalizados existentes (como `@CurrentUser()`).

Aqui está o código do meu Controller e dos DTOs associados para refatorares:

[COLE O SEU CÓDIGO AQUI]
