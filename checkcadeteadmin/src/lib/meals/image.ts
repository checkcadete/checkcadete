/**
 * URL da foto de uma refeição.
 *
 * O backend guarda a imagem no MinIO (bucket privado) e devolve, ao lado do
 * `imageKey`, um `imageUrl` assinado pronto a usar no browser. Esse é o campo
 * preferido. Como alternativa, se o bucket tiver leitura pública, o endereço
 * pode ser montado a partir do `imageKey` com NEXT_PUBLIC_MEAL_IMAGE_BASE_URL.
 */
const PUBLIC_BASE = process.env.NEXT_PUBLIC_MEAL_IMAGE_BASE_URL;

export function mealImageUrl(meal: {
  imageUrl?: string | null;
  imageKey?: string | null;
}): string | null {
  if (meal.imageUrl) return meal.imageUrl;

  const { imageKey } = meal;
  if (!imageKey) return null;

  // Já é um URL completo.
  if (/^https?:\/\//i.test(imageKey)) return imageKey;

  if (!PUBLIC_BASE) return null;

  return `${PUBLIC_BASE.replace(/\/$/, "")}/${imageKey.replace(/^\//, "")}`;
}

/** Há uma foto registada, mesmo que ainda não seja possível mostrá-la. */
export function hasMealImage(imageKey: string | null | undefined): boolean {
  return Boolean(imageKey);
}
