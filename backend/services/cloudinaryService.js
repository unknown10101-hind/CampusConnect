const { cloudinary, configureCloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const ApiError = require('../utils/apiError');

async function uploadImageBuffer(fileBuffer, folder = 'campusconnect/reports') {
  if (!fileBuffer) return null;

  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      'Cloudinary image upload service is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 1200, height: 1200, crop: 'limit' }, { quality: 'auto' }],
      },
      (error, result) => {
        if (error) {
          return reject(new ApiError(502, `Cloudinary upload failed: ${error.message}`));
        }
        return resolve({
          imageUrl: result.secure_url,
          imagePublicId: result.public_id,
        });
      }
    );

    stream.end(fileBuffer);
  });
}

async function deleteImageByPublicId(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return false;
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId);
  return true;
}

module.exports = {
  uploadImageBuffer,
  deleteImageByPublicId,
};
