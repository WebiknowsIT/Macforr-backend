const asyncHandler = require('../../../shared/utils/asyncHandler');
const corporateImportService = require('../services/corporateImportService');

function buildContext(req) {
  return { ipAddress: req.ip, userAgent: req.get('user-agent') || null };
}

const downloadTemplate = asyncHandler(async (_req, res) => {
  const buffer = corporateImportService.buildTemplate();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="corporate-import-template.xlsx"');
  res.send(buffer);
});

const startImport = asyncHandler(async (req, res) => {
  const data = await corporateImportService.createImportBatch({
    file: req.file,
    actor: req.user,
    context: buildContext(req),
  });

  res.status(202).json({
    success: true,
    message: `Import started for ${data.totalRows} row(s)`,
    data,
  });
});

const listImports = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Imports fetched successfully',
    data: await corporateImportService.listImportBatches({ query: req.query }),
  });
});

const getImport = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Import fetched successfully',
    data: await corporateImportService.getImportBatch({ batchId: req.params.id }),
  });
});

module.exports = {
  downloadTemplate,
  startImport,
  listImports,
  getImport,
};
