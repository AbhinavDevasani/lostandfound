import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cloudinary, { configureCloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function pathJoinUploads(fileName) {
  return path.resolve(__dirname, '..', 'uploads', path.basename(fileName));
}

export const processUploadedFiles = async (files = []) => {
  if (!files || files.length === 0) return [];

  const useCloudinary = isCloudinaryConfigured();
  if (useCloudinary) {
    configureCloudinary();
  }

  const results = [];
  for (const file of files) {
    if (useCloudinary) {
      try {
        const uploaded = await cloudinary.uploader.upload(file.path, {
          folder: 'lost-found-detective',
          resource_type: 'image',
        });
        results.push({
          url: uploaded.secure_url,
          publicId: uploaded.public_id,
          localPath: file.path, // kept temporarily for fast Gemini Vision encoding, cleaned up after analysis
          mimeType: file.mimetype || 'image/jpeg',
        });
        continue;
      } catch (err) {
        console.warn('[Upload] Cloudinary upload failed, falling back to local file serving:', err.message);
      }
    }

    results.push({
      url: `/uploads/${file.filename}`,
      publicId: '',
      localPath: file.path,
      mimeType: file.mimetype || 'image/jpeg',
    });
  }

  return results;
};

export const cleanupTempCloudinaryFiles = (images = []) => {
  for (const img of images) {
    if (img?.publicId && img?.localPath && fs.existsSync(img.localPath)) {
      fs.unlink(img.localPath, () => {});
    }
  }
};

export const readImageAsBase64 = async (imageObj) => {
  if (!imageObj) return null;

  // Prefer localPath if it exists on disk
  if (imageObj.localPath && fs.existsSync(imageObj.localPath)) {
    const buffer = fs.readFileSync(imageObj.localPath);
    return {
      data: buffer.toString('base64'),
      mimeType: imageObj.mimeType || 'image/jpeg',
    };
  }

  // If URL is local (/uploads/...), resolve from backend/uploads
  if (imageObj.url && imageObj.url.startsWith('/uploads/')) {
    const fileName = imageObj.url.replace('/uploads/', '');
    const resolved = pathJoinUploads(fileName);
    if (resolved && fs.existsSync(resolved)) {
      const buffer = fs.readFileSync(resolved);
      return {
        data: buffer.toString('base64'),
        mimeType: imageObj.mimeType || 'image/jpeg',
      };
    }
  }

  // Remote URL (e.g. Cloudinary)
  if (imageObj.url && imageObj.url.startsWith('http')) {
    try {
      const resp = await fetch(imageObj.url);
      if (resp.ok) {
        const arrayBuf = await resp.arrayBuffer();
        const contentType = resp.headers.get('content-type') || imageObj.mimeType || 'image/jpeg';
        return {
          data: Buffer.from(arrayBuf).toString('base64'),
          mimeType: contentType.split(';')[0],
        };
      }
    } catch (err) {
      console.warn('[ImageReader] Could not fetch remote image for AI analysis:', err.message);
    }
  }

  return null;
};
