import { Dependencies, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

@Injectable()
@Dependencies(ConfigService)
export class ImageStorageService {
  constructor(configService) {
    this.bucket = configService.get('S3_BUCKET');
    if (this.bucket) {
      this.client = new S3Client({
        region: configService.get('S3_REGION') || 'auto',
        endpoint: configService.get('S3_ENDPOINT'),
        credentials: {
          accessKeyId: configService.get('S3_ACCESS_KEY_ID'),
          secretAccessKey: configService.get('S3_SECRET_ACCESS_KEY'),
        },
      });
    } else {
      this.directory = resolve(configService.get('UPLOADS_DIR') || 'uploads');
    }
  }

  async put(key, buffer) {
    if (this.client) {
      await this.client.send(
        new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: buffer, ContentType: 'image/webp' }),
      );
      return;
    }
    await mkdir(this.directory, { recursive: true });
    await writeFile(join(this.directory, key), buffer);
  }

  async get(key) {
    try {
      if (this.client) {
        const object = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
        return Buffer.from(await object.Body.transformToByteArray());
      }
      return await readFile(join(this.directory, key));
    } catch {
      return null;
    }
  }

  async remove(key) {
    if (this.client) {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
      return;
    }
    await rm(join(this.directory, key), { force: true });
  }
}
