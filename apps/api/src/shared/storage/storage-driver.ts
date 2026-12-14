import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env, isR2Storage } from "../config/env.js";

export interface StorageDriver {
  upload(buffer: Buffer, contentType: string, extension: string): Promise<string>;
}

export class LocalDiskStorageDriver implements StorageDriver {
  async upload(buffer: Buffer, _contentType: string, extension: string): Promise<string> {
    const dir = path.resolve(process.cwd(), env.LOCAL_STORAGE_DIR);
    await mkdir(dir, { recursive: true });
    const key = `${randomUUID()}.${extension}`;
    await writeFile(path.join(dir, key), buffer);
    const base = env.LOCAL_STORAGE_PUBLIC_URL_BASE ?? `${env.API_BASE_URL}/uploads`;
    return `${base.replace(/\/$/, "")}/${key}`;
  }
}

export class R2StorageDriver implements StorageDriver {
  private readonly client: S3Client;

  constructor() {
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
      },
    });
  }

  async upload(buffer: Buffer, contentType: string, extension: string): Promise<string> {
    const key = `badges/${randomUUID()}.${extension}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME as string,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
    return `${(env.R2_PUBLIC_URL_BASE as string).replace(/\/$/, "")}/${key}`;
  }
}

export const storageDriver: StorageDriver = isR2Storage
  ? new R2StorageDriver()
  : new LocalDiskStorageDriver();
