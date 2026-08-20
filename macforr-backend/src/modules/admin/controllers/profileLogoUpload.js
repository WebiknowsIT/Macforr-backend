async function respondProfileLogoUpload({
  req,
  res,
  AppError,
  buildUrl,
  resolvePublicUploadUrl,
  validateProfileLogoDimensions,
  PROFILE_LOGO_MAX_BYTES,
  PROFILE_LOGO_MAX_WIDTH,
  PROFILE_LOGO_MAX_HEIGHT,
  label,
}) {
  const fs = require('fs');
  const path = require('path');

  if (!req.file) {
    throw new AppError('Image file is required (field: file)', 400);
  }

  const absolutePath = path.join(req.file.destination, req.file.filename);

  try {
    const dimensions = validateProfileLogoDimensions(absolutePath, label);
    const storedPath = buildUrl(req, req.file.filename);
    const url = resolvePublicUploadUrl(storedPath, req);

    res.status(201).json({
      success: true,
      message: `${label} uploaded successfully`,
      data: {
        url,
        path: storedPath,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        width: dimensions.width,
        height: dimensions.height,
        maxBytes: PROFILE_LOGO_MAX_BYTES,
        maxWidth: PROFILE_LOGO_MAX_WIDTH,
        maxHeight: PROFILE_LOGO_MAX_HEIGHT,
      },
    });
  } catch (error) {
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
    throw error;
  }
}

module.exports = { respondProfileLogoUpload };
