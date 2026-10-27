import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VALID_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
const DEFAULT_OPENAPI_URL = 'http://localhost:3000/api/v1/docs-json';
const OUTPUT_PATH = path.resolve(process.cwd(), 'src/shared/api/app-openapi.json');

const sanitizeSpec = (doc) => {
  if (!doc || typeof doc !== 'object') return;

  // Garantir que todos os parâmetros 'path' têm required: true
  for (const [, methods] of Object.entries(doc.paths || {})) {
    for (const [, op] of Object.entries(methods || {})) {
      if (Array.isArray(op?.parameters)) {
        for (const param of op.parameters) {
          if (param?.in === 'path' && param.required === false) {
            param.required = true;
          }
        }
      }
    }
  }

  // Normalizar tipos nulos e schemas para compatibilidade OpenAPI 3 / Orval
  const cleanObject = (obj) => {
    if (!obj || typeof obj !== 'object') return;

    for (const key of Object.keys(obj)) {
      if (key === 'type' && obj[key] === 'null') {
        delete obj[key];
      } else if (key === 'examples' && Array.isArray(obj[key])) {
        obj.example = obj[key][0];
        delete obj[key];
      } else if (key === 'oneOf' && Array.isArray(obj[key])) {
        const nullIndex = obj[key].findIndex(
          (s) => s && (s.type === 'null' || Object.keys(s).length === 0),
        );
        if (nullIndex !== -1) {
          obj[key].splice(nullIndex, 1);
          if (obj[key].length === 1) {
            const remaining = obj[key][0];
            delete obj.oneOf;
            Object.assign(obj, remaining);
            obj.nullable = true;
          }
        }
      }
      cleanObject(obj[key]);
    }
  };

  cleanObject(doc);
};

const readSpec = async () => {
  const openApiUrl = process.env.APP_OPENAPI_URL ?? DEFAULT_OPENAPI_URL;

  try {
    if (openApiUrl.startsWith('file://')) {
      const filePath = fileURLToPath(openApiUrl);
      const fileContents = await readFile(filePath, 'utf8');
      return JSON.parse(fileContents);
    }

    if (!/^[a-z]+:\/\//i.test(openApiUrl)) {
      const filePath = path.resolve(process.cwd(), openApiUrl);
      const fileContents = await readFile(filePath, 'utf8');
      return JSON.parse(fileContents);
    }

    const response = await fetch(openApiUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${openApiUrl}: ${response.status} ${response.statusText}`);
    }
    return await response.json();
  } catch (error) {
    console.warn(`Couldn't fetch Swagger from ${openApiUrl}. Falling back to existing spec file.`);
    try {
      const fallback = await readFile(OUTPUT_PATH, 'utf8');
      return JSON.parse(fallback);
    } catch {
      throw new Error(
        `No valid OpenAPI document was found. Start the backend and make sure it exposes ${openApiUrl}, or provide a valid spec file.`,
      );
    }
  }
};

const main = async () => {
  const document = await readSpec();
  sanitizeSpec(document);

  const cleanPaths = {};
  for (const [route, pathItem] of Object.entries(document.paths ?? {})) {
    const safePathItem = pathItem ?? {};
    const validMethods = {};

    for (const [method, operation] of Object.entries(safePathItem)) {
      if (!VALID_METHODS.has(method.toLowerCase())) continue;
      if (operation) {
        validMethods[method] = operation;
      }
    }

    if (Object.keys(validMethods).length > 0) {
      cleanPaths[route] = validMethods;
    }
  }

  const sanitizedDocument = {
    ...document,
    paths: cleanPaths,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(sanitizedDocument, null, 2));

  console.log(`Sanitized OpenAPI spec written to ${OUTPUT_PATH} (${Object.keys(cleanPaths).length} paths)`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
