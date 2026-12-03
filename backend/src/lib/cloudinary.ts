import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';

const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string
): Promise<string> {
  if (!hasCloudinary) {
    // ponytail: local /uploads fallback when Cloudinary keys are not set yet
    const dir = path.join(process.cwd(), 'uploads', folder);
    await fs.mkdir(dir, { recursive: true });
    const filename = `${crypto.randomUUID()}.jpg`;
    await fs.writeFile(path.join(dir, filename), buffer);
    const baseUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 4000}`;
    return `${baseUrl}/uploads/${folder}/${filename}`;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error('Cloudinary upload failed'));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}
