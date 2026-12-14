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

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrlBase: string;
}

function requireR2Config(): R2Config {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME,
    R2_PUBLIC_URL_BASE,
  } = env;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET_NAME ||
    !R2_PUBLIC_URL_BASE
  ) {
    throw new Error(
      "R2StorageDriver constructed without complete R2 config - env.ts's own STORAGE_DRIVER=r2 validation should have prevented this",
    );
  }
  return {
    accountId: R2_ACCOUNT_ID,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    bucketName: R2_BUCKET_NAME,
    publicUrlBase: R2_PUBLIC_URL_BASE,
  };
}

export class R2StorageDriver implements StorageDriver {
  private readonly client: S3Client;
  private readonly config: R2Config;

  constructor() {
    this.config = requireR2Config();
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${this.config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: this.config.accessKeyId,
        secretAccessKey: this.config.secretAccessKey,
      },
    });
  }

  async upload(buffer: Buffer, contentType: string, extension: string): Promise<string> {
    const key = `badges/${randomUUID()}.${extension}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucketName,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
    return `${this.config.publicUrlBase.replace(/\/$/, "")}/${key}`;
  }
}

export const storageDriver: StorageDriver = isR2Storage
  ? new R2StorageDriver()
  : new LocalDiskStorageDriver();
