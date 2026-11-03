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
    private readonly publicUrl?: string;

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
        this.publicUrl = this.config
            .get<string>('storage.publicUrl')
            ?.replace(/\/+$/, '');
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
            const url = await this.client.presignedGetObject(
                this.bucket,
                objectKey,
                expiresInSeconds,
            );
            return this.toPublicUrl(url);
        } catch (error) {
            console.error('Storage presign error:', error);
            throw new InternalServerErrorException(
                'Não foi possível gerar o endereço da imagem.',
            );
        }
    }

    /**
     * Troca a origem interna do link assinado (ex.: "http://minio:9000") pelo
     * prefixo público. A assinatura continua válida porque o proxy dos
     * frontends envia o pedido ao MinIO com o Host interno original.
     */
    private toPublicUrl(signedUrl: string): string {
        if (!this.publicUrl) return signedUrl;
        const { pathname, search } = new URL(signedUrl);
        return `${this.publicUrl}${pathname}${search}`;
    }
}
