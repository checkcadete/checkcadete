import {
    Injectable,
    InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'minio';

@Injectable()
export class StorageService {
    private readonly client: Client;
    private readonly bucket: string;

    constructor(
        private readonly config: ConfigService,
    ) {
        this.client = new Client({
            endPoint: this.config.getOrThrow<string>(
                'storage.endpoint',
            ),
            port: this.config.getOrThrow<number>(
                'storage.port',
            ),
            accessKey: this.config.getOrThrow<string>(
                'storage.accessKey',
            ),
            secretKey: this.config.getOrThrow<string>(
                'storage.secretKey',
            ),
            useSSL: this.config.getOrThrow<boolean>(
                'storage.useSsl',
            ),
        });

        this.bucket = this.config.getOrThrow<string>(
            'storage.bucket',
        );
    }

    async upload(
        objectKey: string,
        buffer: Buffer,
        contentType: string,
    ): Promise<string> {
        try {
            await this.ensureBucket();

            await this.client.putObject(
                this.bucket,
                objectKey,
                buffer,
                buffer.length,
                {
                    'Content-Type': contentType,
                },
            );

            return objectKey;
        } catch (error) {
            console.error('Storage upload error:', error);

            throw new InternalServerErrorException(
                'Não foi possível armazenar a imagem.',
            );
        }
    }

    async delete(objectKey: string): Promise<void> {
        try {
            await this.client.removeObject(
                this.bucket,
                objectKey,
            );
        } catch (error) {
            console.error('Storage delete error:', error);

            throw new InternalServerErrorException(
                'Não foi possível remover a imagem.',
            );
        }
    }

    private async ensureBucket(): Promise<void> {
        const exists = await this.client.bucketExists(
            this.bucket,
        );

        if (!exists) {
            await this.client.makeBucket(this.bucket);
        }
    }

    /** * 
     * URL temporário de leitura para um objecto privado. 
     * O bucket continua fechado: o link é assinado e expira, por isso não serve 
     * para partilhar nem fica válido indefinidamente se aparecer num log. 
     * */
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
}