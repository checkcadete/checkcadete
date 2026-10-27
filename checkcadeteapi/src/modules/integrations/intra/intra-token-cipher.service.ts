import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';

@Injectable()
export class IntraTokenCipherService {
  private readonly key: Buffer; // A chave de criptografia derivada da configuração de segurança do Intra, utilizada para cifrar e decifrar tokens de acesso e refresh.

  constructor(config: ConfigService) {
    this.key = createHash('sha256') // Cria um hash SHA-256 da chave de criptografia fornecida na configuração de segurança do Intra, garantindo que a chave tenha o tamanho adequado para o algoritmo AES-256-GCM.
      .update(config.getOrThrow<string>('security.intraTokenEncryptionKey'))
      .digest();
  }

  encrypt(value: string): string {
    const iv = randomBytes(12); // Gera um vector de inicialização (IV) aleatório de 12 bytes, necessário para o algoritmo AES-256-GCM, garantindo que cada criptografia seja única mesmo para o mesmo valor de entrada.
    const cipher = createCipheriv('aes-256-gcm', this.key, iv); // Cria um objecto de cifra utilizando o algoritmo AES-256-GCM, a chave derivada e o IV gerado, permitindo a cifragem segura do valor de entrada.
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]); // Cifra o valor de entrada (string) utilizando o objecto de cifra, concatenando os dados cifrados com quaisquer dados finais restantes, resultando no valor cifrado completo.
    const tag = cipher.getAuthTag(); // Obtém a tag de autenticação gerada pelo algoritmo AES-256-GCM, que é usada para verificar a integridade e autenticidade dos dados cifrados durante a decifragem.

    // Retorna uma string que concatena o IV, a tag de autenticação e o valor cifrado, todos codificados em base64url, separados por pontos. Esta string é usada para armazenar ou transmitir o token cifrado de forma segura.
    return [iv, tag, encrypted].map((part) => part.toString('base64url')).join('.');
  }

  decrypt(value: string): string {
    // Divide a string cifrada em três partes: IV, tag de autenticação e valor cifrado, decodificando cada parte de base64url para Buffer. Se alguma das partes estiver ausente, lança um erro indicando que o token cifrado do Intra é inválido.
    const [iv, tag, encrypted] = value
      .split('.')
      .map((part) => Buffer.from(part, 'base64url'));

    if (!iv || !tag || !encrypted) {
      throw new Error('Token cifrado do Intra inválido.');
    }

    // Cria um objecto de decifra utilizando o algoritmo AES-256-GCM, a chave derivada e o IV extraído da string cifrada, permitindo a decifragem segura do valor cifrado.
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag); // Define a tag de autenticação no objecto de decifra, permitindo que o algoritmo verifique a integridade e autenticidade dos dados cifrados durante a decifragem. Se a tag não corresponder, a decifragem falhará, indicando que os dados foram alterados ou corrompidos.

    // Retorna o valor decifrado como uma string UTF-8, concatenando os dados decifrados com quaisquer dados finais restantes. Se a decifragem falhar devido a uma tag de autenticação inválida, será lançada uma exceção.
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
      'utf8',
    );
  }
}
