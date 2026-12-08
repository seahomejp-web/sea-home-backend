import multer from 'multer';

const storage = multer.memoryStorage();

// General upload for multiple files (e.g., furniture images)
export const upload = multer({ 
  storage: multer.memoryStorage(), 
  limits: { 
    files: 15,
    fileSize: 5 * 1024 * 1024 // 5MB per file
  } 
});

// Single file upload for avatars
export const uploadSingle = multer({ 
  storage: multer.memoryStorage(), 
  limits: { 
    fileSize: 5 * 1024 * 1024 // 5MB
  } 
});
