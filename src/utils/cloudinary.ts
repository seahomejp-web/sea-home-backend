import { v2 as cloudinary } from 'cloudinary';
import { uploadToLocal } from './uploadToLocal';

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export const uploadImageToCloudinary = async (
  buffer: Buffer,
  originalName: string,
  mimeType: string,
  folder: string
): Promise<string> => {
  if (!isCloudinaryConfigured()) {
    return uploadToLocal(buffer, originalName, mimeType, folder);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `seahomenet/${folder}`,
        resource_type: 'image',
        // Storage-saving compression: max 1280px wide + eco quality + auto WebP/AVIF
        transformation: [
          { width: 1280, crop: 'limit', quality: 'auto:eco', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          return reject(error || new Error('Cloudinary upload failed'));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
};
