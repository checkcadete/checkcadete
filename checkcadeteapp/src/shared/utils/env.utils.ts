import Joi from "joi";

const envSchema = Joi.object({
    NEXT_PUBLIC_API_URL: Joi.string()
        .uri({ scheme: ["http", "https"] })
        .required()
        .messages({
            "string.empty": "NEXT_PUBLIC_API_URL é obrigatória.",
            "string.uri": "NEXT_PUBLIC_API_URL deve ser uma URL válida.",
            "any.required": "NEXT_PUBLIC_API_URL não foi definida.",
        }),
}).unknown(true);

// No Next.js (lado do cliente), referenciar 'process.env' de forma dinâmica
// pode falhar porque o build injeta estaticamente apenas variáveis referenciadas de forma explícita.
const envVars = {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
};

const { value, error } = envSchema.validate(envVars, {
    abortEarly: false,
    allowUnknown: true,
});

if (error) {
    console.error("\n❌ Erro na configuração das variáveis de ambiente:\n");

    error.details.forEach((detail) => {
        console.error(`• ${detail.message}`);
    });

    throw new Error(
        "Aplicação iniciada com variáveis de ambiente inválidas."
    );
}

export const ENV = Object.freeze({
    API_URL: value.NEXT_PUBLIC_API_URL as string,
});

export type Env = typeof ENV;