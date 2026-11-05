import CryptoJS from 'crypto-js';
import { ConfigService } from '@nestjs/config';

export const encrypt = (data: string, config: ConfigService): string | null => {
  try {
    const secretKey = config.getOrThrow<string>('crypto.qrCodeKey');

    // Defina a sua chave de criptografia dentro do parse (ex: "sua-chave-secreta")
    const key = CryptoJS.enc.Utf8.parse(secretKey);

    // Criptografa os dados usando AES com modo ECB e padding Pkcs7
    // AES é um algoritmo de criptografia simétrica, que significa que a mesma chave é usada para criptografar e descriptografar os dados.
    // O modo ECB (Electronic Codebook) é um modo de operação do AES que divide os dados em blocos e criptografa cada bloco separadamente.
    // O padding Pkcs7 é usado para preencher o último bloco de dados, caso ele não seja do tamanho adequado para o algoritmo.
    const encrypted = CryptoJS.AES.encrypt(data, key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    });

    // Converte o ciphertext para Base64 usando o encoder do CryptoJS
    // ciphertext é a parte criptografada dos dados, que é retornada pelo método encrypt do CryptoJS.
    // O resultado é uma string codificada em Base64, que é uma representação textual dos dados binários criptografados.
    return encrypted.ciphertext.toString(CryptoJS.enc.Base64);
  } catch (e) {
    console.error('Erro ao criptografar:', e);
    return null;
  }
};

// Operação inversa de encrypt (Base64 -> texto). Devolve null quando o valor
// não é um texto cifrado com esta chave (Base64 inválido, padding errado ou
// resultado que não é UTF-8).
export const decrypt = (
  base64Ciphertext: string,
  config: ConfigService,
): string | null => {
  const secretKey = config.getOrThrow<string>('crypto.qrCodeKey');

  try {
    const key = CryptoJS.enc.Utf8.parse(secretKey);
    const decrypted = CryptoJS.AES.decrypt(
      CryptoJS.lib.CipherParams.create({
        ciphertext: CryptoJS.enc.Base64.parse(base64Ciphertext),
      }),
      key,
      {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7,
      },
    );

    const text = decrypted.toString(CryptoJS.enc.Utf8);
    return text || null;
  } catch {
    // Malformed UTF-8 / dados corrompidos
    return null;
  }
};
