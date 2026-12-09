
const sharp = require('sharp');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const IMAGE_DIRECTORY = path.resolve(
  __dirname,
  '../../uploads/products'
);

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const MAX_DIMENSION = 4000;

// Process and securely save a JPG or PNG image.
async function saveProductImage(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new Error('No image was provided');
  }

  if (
    file.buffer.length === 0 ||
    file.buffer.length > MAX_IMAGE_SIZE
  ) {
    throw new Error('Image must be smaller than 2 MB');
  }

  if (
    !['image/jpeg', 'image/png'].includes(file.mimetype)
  ) {
    throw new Error('Only JPG and PNG images are allowed');
  }

  let metadata;

  try {
    metadata = await sharp(file.buffer, {
      limitInputPixels: MAX_DIMENSION * MAX_DIMENSION,
      failOn: 'error'
    }).metadata();
  } catch (error) {
    throw new Error('Invalid or corrupted image');
  }

  if (
    !['jpeg', 'png'].includes(metadata.format) ||
    !metadata.width ||
    !metadata.height ||
    metadata.width > MAX_DIMENSION ||
    metadata.height > MAX_DIMENSION
  ) {
    throw new Error('Invalid image format or dimensions');
  }

  // Re-encode into JPEG to strip most metadata and
  // avoid saving the original untrusted file.
  const processed = await sharp(file.buffer, {
    limitInputPixels: MAX_DIMENSION * MAX_DIMENSION,
    failOn: 'error'
  })
    .rotate()
    .resize({
      width: 1200,
      height: 1200,
      fit: 'inside',
      withoutEnlargement: true
    })
    .jpeg({
      quality: 82,
      mozjpeg: true
    })
    .toBuffer();

  await fs.mkdir(IMAGE_DIRECTORY, {
    recursive: true
  });

  const filename = `${crypto.randomUUID()}.jpg`;

  await fs.writeFile(
    path.join(IMAGE_DIRECTORY, filename),
    processed,
    { flag: 'wx' }
  );

  return filename;
}

// Safely remove an image when needed.
async function deleteProductImage(filename) {
  if (
    typeof filename !== 'string' ||
    !/^[a-f0-9-]{36}\.jpg$/.test(filename)
  ) {
    return;
  }

  try {
    await fs.unlink(
      path.join(IMAGE_DIRECTORY, filename)
    );
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

module.exports = {
  saveProductImage,
  deleteProductImage,
  IMAGE_DIRECTORY
};