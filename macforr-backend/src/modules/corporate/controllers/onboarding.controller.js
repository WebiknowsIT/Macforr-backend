const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const onboardingService = require('../services/onboarding.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const getStatus = asyncHandler(async (req, res) => {
  const data = await onboardingService.getStatus({ userId: req.user.id, req });

  res.json({
    success: true,
    message: 'Onboarding status fetched successfully',
    data,
  });
});

const verifyPan = asyncHandler(async (req, res) => {
  const pan = req.body.pan || req.body.pan_number;
  const isNri = req.body.isNri ?? req.body.is_nri;

  const data = await onboardingService.verifyPan({
    userId: req.user.id,
    pan,
    isNri,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.isNri ? 'NRI onboarding selected — PAN and company verification skipped' : 'PAN verified successfully',
    data,
  });
});

const saveOwner = asyncHandler(async (req, res) => {
  const fullName = req.body.fullName || req.body.name;
  const companyPosition = req.body.companyPosition || req.body.position;

  const data = await onboardingService.saveOwner({
    userId: req.user.id,
    fullName,
    companyPosition,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Authorized person saved successfully',
    data,
  });
});

const initializeDigilocker = asyncHandler(async (req, res) => {
  const data = await onboardingService.initializeDigilocker({
    userId: req.user.id,
    redirectUrl: req.body.redirectUrl || req.body.redirect_url,
    skipMainScreen: req.body.skipMainScreen ?? req.body.skip_main_screen,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Digilocker session created successfully',
    data,
  });
});

const completeDigilocker = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeDigilocker({
    userId: req.user.id,
    clientId: req.body.clientId || req.body.client_id,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Aadhaar verified successfully',
    data,
  });
});

const digilockerWebhook = asyncHandler(async (req, res) => {
  const data = await onboardingService.handleDigilockerWebhook({
    clientId: req.body.client_id || req.body.clientId,
    status: req.body.status,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Webhook received',
    data,
  });
});

const uploadESignature = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadESignature({
    userId: req.user.id,
    file: req.file,
    source: req.body.source,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'E-signature saved successfully',
    data,
  });
});

const verifyCin = asyncHandler(async (req, res) => {
  const cin = req.body.cin || req.body.id_number || req.body.idNumber;
  const skip = req.body.skip ?? req.body.skipCin ?? req.body.skip_cin;
  const gst = req.body.gst || req.body.gstin || req.body.gst_number || req.body.gstNumber;

  const data = await onboardingService.verifyCin({
    userId: req.user.id,
    cin,
    skip,
    gst,
    context: buildRequestContext(req),
  });

  let message = 'CIN verified successfully';
  if (data.skipped) {
    message = 'CIN verification skipped';
  } else if (data.gstSaved) {
    message = 'GST saved successfully';
  }

  res.json({
    success: true,
    message,
    data,
  });
});

const uploadOrganizationDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadOrganizationDocument({
    userId: req.user.id,
    file: req.file,
    documentType: req.body.documentType || req.body.type,
    label: req.body.label || req.body.documentName,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Organization document uploaded successfully',
    data,
  });
});

const deleteOrganizationDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.deleteOrganizationDocument({
    userId: req.user.id,
    documentId: req.params.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Organization document deleted successfully',
    data,
  });
});

const deleteOtherOrganizationDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.deleteOtherOrganizationDocument({
    userId: req.user.id,
    payload: { ...req.query, ...req.body },
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Other organization document deleted successfully',
    data,
  });
});

const completeOrganizationDocuments = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeOrganizationDocuments({
    userId: req.user.id,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Organization documents step completed',
    data,
  });
});

const listMasters = asyncHandler(async (_req, res) => {
  const data = await onboardingService.listOnboardingMasters();

  res.json({
    success: true,
    message: 'Onboarding masters fetched successfully',
    data,
  });
});

function pickUploadedFile(files, field) {
  if (!files) return null;
  const list = files[field];
  return Array.isArray(list) && list[0] ? list[0] : null;
}

const saveCompanyProfile = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveCompanyProfile({
    userId: req.user.id,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company profile saved successfully',
    data,
  });
});

const saveCompanyProfileBranding = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveCompanyProfileBranding({
    userId: req.user.id,
    payload: req.body || {},
    files: {
      logo: pickUploadedFile(req.files, 'logo'),
      cover: pickUploadedFile(req.files, 'cover'),
    },
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company branding saved successfully',
    data,
  });
});

const saveCompanyProfileInformation = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveCompanyProfileInformation({
    userId: req.user.id,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company information saved successfully',
    data,
  });
});

const saveCompanyProfileContact = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveCompanyProfileContact({
    userId: req.user.id,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Contact and business presence saved successfully',
    data,
  });
});

const saveCompanyProfileShowcase = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveCompanyProfileShowcase({
    userId: req.user.id,
    payload: req.body || {},
    files: {
      video: pickUploadedFile(req.files, 'video'),
      presentation: pickUploadedFile(req.files, 'presentation'),
    },
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company profile details saved successfully',
    data,
  });
});

const uploadCompanyProfileMedia = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadCompanyProfileMedia({
    userId: req.user.id,
    file: req.file,
    kind: req.body.kind,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company profile media uploaded successfully',
    data,
  });
});

const completeCompanyProfile = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeCompanyProfile({
    userId: req.user.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company Profile Media completed',
    data,
  });
});

const getBusinessOverview = asyncHandler(async (req, res) => {
  const data = await onboardingService.getBusinessOverview({ userId: req.user.id, req });

  res.json({
    success: true,
    message: 'Business Overview & Capital fetched successfully',
    data,
  });
});

const saveAuthorizedCapital = asyncHandler(async (req, res) => {
  const data = await onboardingService.saveAuthorizedCapital({
    userId: req.user.id,
    payload: req.body || {},
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Authorized share capital saved successfully',
    data,
  });
});

const savePaidUpCapital = asyncHandler(async (req, res) => {
  const data = await onboardingService.savePaidUpCapital({
    userId: req.user.id,
    payload: req.body || {},
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Paid-up share capital saved successfully',
    data,
  });
});

const uploadCapitalDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadCapitalDocument({
    userId: req.user.id,
    file: req.file,
    kind: req.body.kind || req.params.kind,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Capital document uploaded successfully',
    data,
  });
});

const downloadShareholderTemplate = asyncHandler(async (_req, res) => {
  const buffer = onboardingService.getShareholderTemplateXlsx();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="shareholders-template.xlsx"');
  res.send(buffer);
});

const addShareholder = asyncHandler(async (req, res) => {
  const data = await onboardingService.addShareholder({
    userId: req.user.id,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Shareholder added successfully',
    data,
  });
});

const updateShareholder = asyncHandler(async (req, res) => {
  const data = await onboardingService.updateShareholder({
    userId: req.user.id,
    shareholderId: req.params.id,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Shareholder updated successfully',
    data,
  });
});

const uploadShareholders = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadShareholders({
    userId: req.user.id,
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Shareholders imported successfully',
    data,
  });
});

const deleteShareholder = asyncHandler(async (req, res) => {
  const data = await onboardingService.deleteShareholder({
    userId: req.user.id,
    shareholderId: req.params.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Shareholder deleted successfully',
    data,
  });
});

const completeBusinessOverview = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeBusinessOverview({
    userId: req.user.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Business Overview & Capital completed',
    data,
  });
});

const getFinancialInformation = asyncHandler(async (req, res) => {
  const data = await onboardingService.getFinancialInformation({ userId: req.user.id, req });

  res.json({
    success: true,
    message: 'Financial information fetched successfully',
    data,
  });
});

const uploadFinancialDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadFinancialDocument({
    userId: req.user.id,
    payload: req.body || {},
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Your company account has been updated successfully',
    data,
  });
});

const getFinancialDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.getFinancialDocument({
    userId: req.user.id,
    documentId: req.params.id,
    req,
  });

  res.json({
    success: true,
    message: 'Financial document fetched successfully',
    data,
  });
});

const deleteFinancialDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.deleteFinancialDocument({
    userId: req.user.id,
    documentId: req.params.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Financial document deleted successfully',
    data,
  });
});

const completeFinancialInformation = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeFinancialInformation({
    userId: req.user.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Financial Information completed',
    data,
  });
});

const getDebtStructure = asyncHandler(async (req, res) => {
  const data = await onboardingService.getDebtStructure({ userId: req.user.id, req });

  res.json({
    success: true,
    message: 'Debt structure fetched successfully',
    data,
  });
});

const uploadDebtDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.uploadDebtDocument({
    userId: req.user.id,
    payload: req.body || {},
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Your company documents updated successfully',
    data,
  });
});

const deleteDebtDocument = asyncHandler(async (req, res) => {
  const data = await onboardingService.deleteDebtDocument({
    userId: req.user.id,
    documentId: req.params.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Document deleted successfully',
    data,
  });
});

const completeDebtStructure = asyncHandler(async (req, res) => {
  const data = await onboardingService.completeDebtStructure({
    userId: req.user.id,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Onboarding completed successfully',
    data,
  });
});

module.exports = {
  getStatus,
  verifyPan,
  saveOwner,
  initializeDigilocker,
  completeDigilocker,
  digilockerWebhook,
  uploadESignature,
  verifyCin,
  uploadOrganizationDocument,
  deleteOrganizationDocument,
  deleteOtherOrganizationDocument,
  completeOrganizationDocuments,
  listMasters,
  saveCompanyProfile,
  saveCompanyProfileBranding,
  saveCompanyProfileInformation,
  saveCompanyProfileContact,
  saveCompanyProfileShowcase,
  uploadCompanyProfileMedia,
  completeCompanyProfile,
  getBusinessOverview,
  saveAuthorizedCapital,
  savePaidUpCapital,
  uploadCapitalDocument,
  downloadShareholderTemplate,
  addShareholder,
  updateShareholder,
  uploadShareholders,
  deleteShareholder,
  completeBusinessOverview,
  getFinancialInformation,
  uploadFinancialDocument,
  getFinancialDocument,
  deleteFinancialDocument,
  completeFinancialInformation,
  getDebtStructure,
  uploadDebtDocument,
  deleteDebtDocument,
  completeDebtStructure,
};
