import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const TYPES: Record<string, { ext: string; magic: number[] }> = {
  "application/pdf": { ext: "pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
};
const MAX_BYTES = 5 * 1024 * 1024;

/** Used by the documents module. The bucket must be private. */
@Injectable()
export class StorageService {
  constructor(private readonly config: ConfigService) {}

  /** Reports configuration only. It does not contact Supabase. */
  status() {
    return {
      configured: Boolean(
        this.config.get("SUPABASE_URL") &&
        this.config.get("SUPABASE_SERVICE_ROLE_KEY"),
      ),
      bucket: this.config.get<string>(
        "SUPABASE_STORAGE_BUCKET",
        "private-documents",
      ),
    };
  }

  async upload(ownerId: string, body: Buffer, mimeType: string) {
    const type = TYPES[mimeType];
    if (!type || !type.magic.every((b, i) => body[i] === b))
      throw new BadRequestException("Upload a PDF, JPG or PNG file.");
    if (body.length > MAX_BYTES)
      throw new BadRequestException("The file must be under 5 MB.");
    const path = `${ownerId}/${randomUUID()}.${type.ext}`;
    const { error } = await this.bucket().upload(path, body, {
      contentType: mimeType,
    });
    if (error)
      throw new ServiceUnavailableException("The file could not be stored.");
    return path;
  }

  async signedUrl(path: string) {
    const { data, error } = await this.bucket().createSignedUrl(path, 300);
    if (error)
      throw new ServiceUnavailableException("The file is unavailable.");
    return data.signedUrl;
  }

  async remove(path: string) {
    const { error } = await this.bucket().remove([path]);
    if (error)
      throw new ServiceUnavailableException("The file could not be deleted.");
  }

  private bucket() {
    const url = this.config.get<string>("SUPABASE_URL");
    const key = this.config.get<string>("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key)
      throw new ServiceUnavailableException("Storage is not configured.");
    return createClient(url, key, {
      auth: { persistSession: false },
    }).storage.from(
      this.config.get("SUPABASE_STORAGE_BUCKET", "private-documents"),
    );
  }
}
