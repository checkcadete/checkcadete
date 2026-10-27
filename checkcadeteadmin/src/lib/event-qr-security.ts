"use client";

import { useEffect, useState } from "react";

const QR_PREFIX = "42EV1.";
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Esta chave só torna a credencial opaca nesta demonstração client-side.
// Em produção, a cifra, a decifragem e a validação de utilização devem ser
// feitas no servidor com uma chave secreta (nunca enviada para o navegador).
const DEMO_KEY_MATERIAL = "42-luanda-event-qr-demo-key-v1";

export interface EncryptedEventQrPayload {
  version: 1;
  participantId: string;
  eventId: string;
  token: string;
  issuedAt: string;
}

type ParticipantCredential = Pick<EncryptedEventQrPayload, "participantId" | "eventId" | "token">;

let encryptionKeyPromise: Promise<CryptoKey> | null = null;

const getEncryptionKey = () => {
  if (!encryptionKeyPromise) {
    encryptionKeyPromise = globalThis.crypto.subtle
      .digest("SHA-256", textEncoder.encode(DEMO_KEY_MATERIAL))
      .then((keyMaterial) =>
        globalThis.crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, [
          "encrypt",
          "decrypt",
        ]),
      );
  }
  return encryptionKeyPromise;
};

const toBase64Url = (bytes: Uint8Array) => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const fromBase64Url = (value: string) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

export async function encryptEventQrPayload(credential: ParticipantCredential): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const payload: EncryptedEventQrPayload = {
    version: 1,
    ...credential,
    issuedAt: new Date().toISOString(),
  };
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await getEncryptionKey(),
    textEncoder.encode(JSON.stringify(payload)),
  );

  return `${QR_PREFIX}${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptEventQrPayload(raw: string): Promise<EncryptedEventQrPayload | null> {
  try {
    if (!raw.startsWith(QR_PREFIX)) return null;
    const [ivValue, encryptedValue] = raw.slice(QR_PREFIX.length).split(".");
    if (!ivValue || !encryptedValue) return null;
    const decrypted = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64Url(ivValue) },
      await getEncryptionKey(),
      fromBase64Url(encryptedValue),
    );
    const payload = JSON.parse(textDecoder.decode(decrypted)) as EncryptedEventQrPayload;
    if (
      payload.version !== 1 ||
      typeof payload.participantId !== "string" ||
      typeof payload.eventId !== "string" ||
      typeof payload.token !== "string"
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function useEncryptedEventQrPayload(credential: ParticipantCredential | null) {
  const [result, setResult] = useState<{ forToken: string | null; value: string | null }>({
    forToken: null,
    value: null,
  });
  // A chave serializada é estável enquanto a credencial não mudar. Não use o
  // objeto `credential` como dependência: ele pode ser recriado pelo componente
  // pai em cada renderização e causar uma geração infinita do QR Code.
  const credentialKey = credential
    ? JSON.stringify([credential.participantId, credential.eventId, credential.token])
    : null;

  useEffect(() => {
    if (!credentialKey) return;
    const [participantId, eventId, token] = JSON.parse(credentialKey) as [string, string, string];
    let cancelled = false;
    encryptEventQrPayload({ participantId, eventId, token })
      .then((value) => {
        if (!cancelled) setResult({ forToken: credentialKey, value });
      })
      .catch(() => {
        if (!cancelled) setResult({ forToken: credentialKey, value: null });
      });
    return () => {
      cancelled = true;
    };
  }, [credentialKey]);

  return {
    payload: result.forToken === credentialKey ? result.value : null,
    isLoading: Boolean(credentialKey && result.forToken !== credentialKey),
  };
}
