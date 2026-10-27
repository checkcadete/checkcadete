# Fotos das refeições não chegam ao frontend

**Para:** equipa do `checkcadeteapi`
**Módulo:** `src/modules/meals` + `src/modules/storage`
**Estado:** o upload funciona; falta forma de ler a imagem.

---

## O problema em duas linhas

A imagem é guardada no MinIO sem erro, mas a API devolve apenas a chave do
objecto (`imageKey`). Não existe nenhum endpoint que sirva o ficheiro, nem URL
assinado, e o bucket é privado — por isso o browser recebe uma chave que não
consegue transformar em imagem, e os cartões de refeição mostram um marcador
em vez da fotografia.

## A cadeia, passo a passo

| Passo                                | Onde                                           | Estado                                       |
| ------------------------------------ | ---------------------------------------------- | -------------------------------------------- |
| Upload para o MinIO                  | `meals.service.ts` → `StorageService.upload()` | ✅ funciona                                  |
| `imageKey` guardado na base de dados | `Meal.imageKey`                                | ✅ funciona                                  |
| API devolve a imagem                 | `MealsMapper.toResponse()`                     | ⚠️ devolve só `imageKey`, não um URL         |
| Método de leitura no storage         | `StorageService`                               | ❌ só tem `upload`, `delete`, `ensureBucket` |
| Endpoint que sirva o ficheiro        | —                                              | ❌ não existe                                |
| Bucket acessível ao browser          | MinIO `checkcadete`                            | ❌ privado                                   |

### Como confirmar em 30 segundos

O MinIO está de pé (`:9000` responde 200 em `/minio/health/live`), mas o bucket
recusa leitura anónima:

```console
$ curl -i http://localhost:9000/checkcadete/meals/qualquer-coisa.png
HTTP/1.1 403 Forbidden

<?xml version="1.0" encoding="UTF-8"?>
<Error>
  <Code>AccessDenied</Code>
  <Message>Access Denied.</Message>
  <BucketName>checkcadete</BucketName>
</Error>
```

Nota sobre as portas, porque baralha: o `:9001` é a **consola** de administração
(uma aplicação web); quem serve objectos é o `:9000`, a API S3. Ter a consola a
funcionar não significa que as imagens estejam acessíveis.

E em todo o backend só há um sítio a devolver `image/png` — o QR Code dos
participantes, em `participants.controller.ts`. Para refeições não há nada.

---

## Solução proposta: URL assinado

Acrescentar um método de leitura ao `StorageService` e devolver um `imageUrl` ao
lado do `imageKey`. São duas alterações pequenas e não mexem no upload.

### 1. `src/modules/storage/storage.service.ts`

```ts
/**
 * URL temporário de leitura para um objecto privado.
 *
 * O bucket continua fechado: o link é assinado e expira, por isso não serve
 * para partilhar nem fica válido indefinidamente se aparecer num log.
 */
async presignedUrl(
    objectKey: string,
    expiresInSeconds = 60 * 60, // 1 hora
): Promise<string> {
    try {
        return await this.client.presignedGetObject(
            this.bucket,
            objectKey,
            expiresInSeconds,
        );
    } catch (error) {
        console.error('Storage presign error:', error);

        throw new InternalServerErrorException(
            'Não foi possível gerar o endereço da imagem.',
        );
    }
}
```

O `presignedGetObject` já existe no SDK que está instalado (`minio@^8.0.7`).

### 2. `src/modules/meals/meals.mapper.ts`

O mapper passa a ser assíncrono, porque a assinatura devolve uma `Promise`:

```ts
import { Injectable } from "@nestjs/common";
import { Meal } from "../../../generated/prisma/client";
import { StorageService } from "../storage/storage.service";

@Injectable()
export class MealsMapper {
  constructor(private readonly storage: StorageService) {}

  async toResponse(meal: Meal) {
    return {
      id: meal.id,
      name: meal.name,
      type: meal.type,
      quantity: meal.quantity,
      cursusId: meal.cursusId,
      imageKey: meal.imageKey,
      // Novo. `null` quando a refeição não tem foto.
      imageUrl: meal.imageKey ? await this.storage.presignedUrl(meal.imageKey) : null,
      createdAt: meal.createdAt,
      updatedAt: meal.updatedAt,
    };
  }

  async toResponseList(meals: Meal[]) {
    return Promise.all(meals.map((meal) => this.toResponse(meal)));
  }
}
```

### 3. `src/modules/meals/meals.service.ts`

Acrescentar `await` nas quatro chamadas ao mapper — linhas 56, 89, 115 e 173:

```ts
return await this.mapper.toResponse(meal);
```

Não é preciso mexer em módulos: o `MealsModule` já importa o `StorageModule`, e
o `StorageModule` já exporta o `StorageService` — a injecção no mapper funciona
tal como está.

### Sobre o custo

A assinatura é calculada localmente pelo SDK — não há chamada de rede ao MinIO
por imagem. Numa listagem de 20 refeições são 20 assinaturas em memória.

---

## O que o frontend já faz

**Nenhuma alteração é necessária do lado do admin.** O helper
`src/lib/meals/image.ts` já trata os dois casos:

```ts
// Já é um URL completo: o backend passou a devolver o endereço da imagem.
if (/^https?:\/\//i.test(imageKey)) return imageKey;
```

Basta que o campo chegue como URL — seja em `imageUrl` (e nesse caso ajustamos
uma linha no admin para o ler) ou no próprio `imageKey`. Assim que a API
devolver o endereço, as fotos aparecem.

---

## Alternativas consideradas

**Tornar o bucket público** (consola do MinIO → `checkcadete` → Anonymous →
regra `readonly` no prefixo `meals/`) resolve sem escrever código nenhum, e o
admin só precisa da variável `NEXT_PUBLIC_MEAL_IMAGE_BASE_URL`. É a via mais
rápida para desbloquear o desenvolvimento.

O reparo é que fica **público para sempre a quem souber a chave** — sem sessão e
sem expiração. Para fotos de pratos do refeitório talvez seja aceitável; se
algum dia lá forem parar fotografias com pessoas, deixa de ser. Por isso fica
como solução de recurso e não como a recomendada.

**Endpoint próprio** (`GET /meals/:id/image` a transmitir o ficheiro, como já se
faz no QR dos participantes) é a opção com melhor controlo de acesso, porque
passa pelo `JwtAuthGuard`. Custa mais: obriga a mais uma rota, e cada imagem
passa a atravessar o servidor Nest em vez de ir directa ao MinIO. Vale a pena
se as fotos vierem a ser sensíveis.

A do URL assinado fica no meio: mantém o bucket fechado, dá expiração e não põe
tráfego de imagens a passar pela API.
