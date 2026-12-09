
const multer = require('multer');
const crypto = require('node:crypto');

// Maximum image size: 2 MB
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

// Store the uploaded file in memory temporarily.
// It will only be saved after its contents are checked.
const storage = multer.memoryStorage();

const upload = multer({
  storage,

  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 1,
    fields: 10,
    parts: 11
  },

  fileFilter(req, file, callback) {
    const acceptedTypes = [
      'image/jpeg',
      'image/png'
    ];

    if (!acceptedTypes.includes(file.mimetype)) {
      return callback(
        new Error('Only JPG and PNG images are allowed')
      );
    }

    callback(null, true);
  }
});

// Check the actual file signature.
// A browser-supplied MIME type alone is not trustworthy.
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer)) {
    return null;
  }

  // JPEG signature
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return {
      extension: '.jpg',
      mimeType: 'image/jpeg'
    };
  }

  // PNG signature
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a
      ])
    )
  ) {
    return {
      extension: '.png',
      mimeType: 'image/png'
    };
  }

  return null;
}

// Generate a random filename instead of using
// the original filename supplied by the browser.
function createImageFilename(extension) {
  return crypto.randomUUID() + extension;
}

module.exports = {
  upload,
  detectImageType,
  createImageFilename,
  MAX_IMAGE_SIZE
};