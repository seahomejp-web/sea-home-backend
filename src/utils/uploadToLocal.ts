import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import config from '../config/environment.config';

export const uploadToLocal = async (
  buffer: Buffer,
  originalName: string,
  mimeType: string,
  folder: string
): Promise<string> => {
  // Ensure uploads directory exists
  const folderPath = path.join(config.UPLOADS_DIR, folder);
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath, { recursive: true });
  }

  // Generate unique filename
  const fileExtension = originalName.split('.').pop();
  const fileName = `${uuidv4()}.${fileExtension}`;
  const filePath = path.join(folderPath, fileName);

  // Write file to disk
  fs.writeFileSync(filePath, buffer);

  // Return relative URL path
  return `/uploads/${folder}/${fileName}`;
};
