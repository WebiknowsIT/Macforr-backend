const AppError = require('../errors/AppError');
const dns = require('dns');
const { resolvePanTypeFromCategory, validatePan } = require('../utils/pan');

dns.setDefaultResultOrder('ipv4first');

const DEFAULT_BASE_URL = 'https://sandbox.surepass.app';
const PAN_TO_CIN_PATH = '/api/v1/corporate/pan-to-cin';
const PAN_VERIFY_PATH = '/api/v1/pan/pan-verify';
const PAN_COMPREHENSIVE_PATH = '/api/v1/pan/pan-comprehensive';

function getConfig() {
  return {
    baseUrl: String(process.env.SUREPASS_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, ''),
    token: String(process.env.SUREPASS_TOKEN || process.env.SUREPASS_BEARER_TOKEN || '').trim(),
    timeoutMs: Number(process.env.SUREPASS_TIMEOUT_MS || 0),
  };
}

function isSurepassMockEnabled() {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  const value = String(process.env.SUREPASS_MOCK || '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(value);
}

function canUseStub() {
  return isSurepassMockEnabled() || (process.env.NODE_ENV !== 'production' && !getConfig().token);
}

function logSurepassMockWarning() {
  if (!isSurepassMockEnabled()) {
    return;
  }

  console.warn(
    '[SUREPASS_MOCK] ON — PAN comprehensive, PAN-to-CIN, bank verify, pull-KRA, Digilocker, and CIN company-details use local fixtures (disabled when NODE_ENV=production)'
  );
}

const MOCK_PAN_VERIFY_PAYLOAD = {
  data: {
    client_id: 'pan_verify_mock_client',
    pan_number: 'ABCPG1234H',
    full_name: 'JANE DOE',
    full_name_split: {
      title: null,
      first_name: 'JANE',
      middle_name: null,
      last_name: 'DOE',
    },
    dob: '1990-01-15',
    aadhaar_linked: true,
    dob_verified: true,
    name_match: true,
    status: 'valid',
    category: 'Individual',
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

const MOCK_PAN_COMPREHENSIVE_INDIVIDUAL_PAYLOAD = {
  data: {
    client_id: 'pan_comprehensive_mock_individual',
    pan_number: 'ABCPG1234H',
    full_name: 'JANE DOE',
    full_name_split: ['', 'JANE', 'DOE'],
    masked_aadhaar: 'XXXXXXXX1234',
    address: {
      line_1: '',
      line_2: '',
      street_name: '',
      zip: '',
      city: '',
      state: '',
      country: '',
      full: '',
    },
    email: null,
    phone_number: null,
    gender: 'female',
    dob: '1990-01-15',
    input_dob: null,
    aadhaar_linked: true,
    dob_verified: true,
    dob_check: true,
    category: 'individual',
    status: 'valid',
    less_info: false,
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

const MOCK_PAN_COMPREHENSIVE_COMPANY_PAYLOAD = {
  data: {
    client_id: 'pan_comprehensive_mock_company',
    pan_number: 'AAMCM3175B',
    full_name: 'DAWNTECH ELECTRONICS PRIVATE LIMITED',
    full_name_split: ['', '', 'DAWNTECH ELECTRONICS PRIVATE LIMITED'],
    masked_aadhaar: null,
    address: {
      line_1: '',
      line_2: '',
      street_name: '',
      zip: '',
      city: '',
      state: '',
      country: '',
      full: '',
    },
    email: null,
    phone_number: null,
    gender: '',
    dob: '2018-12-21',
    input_dob: null,
    aadhaar_linked: null,
    dob_verified: false,
    dob_check: false,
    category: 'company',
    status: 'valid',
    less_info: true,
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

const MOCK_PAN_TO_CIN_PAYLOAD = {
  data: {
    client_id: 'corporate_pan_cin_wNdvfmZTEyDBaiNAeZdg',
    cin_number: 'L64200MH1986PLC041370',
    company_name_search: 'TECH MAHINDRA LIMITED',
    company_name: 'TECH MAHINDRA LIMITED',
    company_type: 'ltd',
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

const MOCK_DIGILOCKER_INITIALIZE_PAYLOAD = {
  data: {
    client_id: 'digilocker_oQPbtiVvjLbACqiPBiez',
    token:
      '.eJyrVkrOyUzNK4nPTFGyUkrJTM_MyU_OTi2Kzw8MSCrJDCvL8klydC7MDHDKTK1S0lFKTyxJLU-sBKotTsxLScqvAIqVVBakomhWqgUAX-ge6Q.aoWT4w.V5QaSjfqsgBoLdnJfmIBXWqz8e8',
    url: 'https://digilocker-sdk.notbot.in/?gateway=sandbox&type=digilocker&token=.eJyrVkrOyUzNK4nPTFGyUkrJTM_MyU_OTi2Kzw8MSCrJDCvL8klydC7MDHDKTK1S0lFKTyxJLU-sBKotTsxLScqvAIqVVBakomhWqgUAX-ge6Q.aoWT4w.V5QaSjfqsgBoLdnJfmIBXWqz8e8&auth_type=web',
    expiry_seconds: 1800.0,
  },
  status_code: 200,
  message_code: 'success',
  message: 'Success',
  success: true,
};

const MOCK_COMPANY_DETAILS_PAYLOAD = {
  data: {
    client_id: 'company_VxnpnqIgEtFTmTlDpucz',
    company_id: 'U65999MH1995PLC123456',
    company_type: 'Company',
    company_name: 'FINSERV LIMITED',
    details: {
      company_info: {
        cin: 'U65999MH1995PLC123456',
        roc_code: 'Mumbai',
        registration_number: '123456',
        company_category: 'Company limited by Shares',
        class_of_company: 'Public',
        company_sub_category: 'Non-govt company',
        authorized_capital: '1750000000',
        paid_up_capital: '1500000000',
        number_of_members: '0',
        date_of_incorporation: '1995-03-14',
        registered_address:
          'J.B. Nagar Metro Station, J.B. Nagar, Andheri (E) Mumbai Mumbai City MH 400059 IN',
        address_other_than_ro: '-',
        email_id: 'nikita.@FINSERV.com',
        listed_status: 'Unlisted',
        active_compliance: null,
        suspended_at_stock_exchange: '-',
        last_agm_date: '2023-09-06',
        last_bs_date: '2023-03-31',
        company_status: 'Active',
        status_under_cirp: null,
      },
      directors: [
        {
          din_number: '123456',
          director_name: 'AMIT GOYAL',
          start_date: '2014-08-04',
          end_date: '1800-01-01',
          surrendered_din: null,
        },
        {
          din_number: '456789',
          director_name: 'CHANDRASHEKHAR GURUSWAMY AIYAR',
          start_date: '2016-03-30',
          end_date: '1800-01-01',
          surrendered_din: null,
        },
        {
          din_number: '987456',
          director_name: 'AMIT KHANDELWAL',
          start_date: '2014-08-04',
          end_date: '1800-01-01',
          surrendered_din: null,
        },
        {
          din_number: '654321',
          director_name: 'AMITH AGARWAL',
          start_date: '2014-08-04',
          end_date: '1800-01-01',
          surrendered_din: null,
        },
      ],
      charges: [
        {
          assets_under_charge: ' Book debts',
          charge_amount: '150000000',
          date_of_creation: '2015-10-20',
          date_of_modification: '1800-01-01',
          status: 'CLOSED',
        },
        {
          assets_under_charge: ' Book debts; Standard asset portfolio',
          charge_amount: '50000000',
          date_of_creation: '2016-08-30',
          date_of_modification: '1800-01-01',
          status: 'OPEN',
        },
      ],
    },
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

function withMockSource(result) {
  return { ...result, source: 'mock' };
}

function stubPanToCin(panNumber) {
  return withMockSource(parsePanToCin(MOCK_PAN_TO_CIN_PAYLOAD, panNumber));
}

function stubPanVerify({ pan, fullName, dob }) {
  const payload = JSON.parse(JSON.stringify(MOCK_PAN_VERIFY_PAYLOAD));
  payload.data.pan_number = pan;
  payload.data.full_name = String(fullName || payload.data.full_name).trim().toUpperCase();
  payload.data.dob = dob || payload.data.dob;
  return withMockSource(parsePanVerify(payload, pan));
}

function stubPanComprehensive(panNumber, options = {}) {
  const normalizedPan = String(panNumber || '').trim().toUpperCase();
  const isIndividual = normalizedPan.charAt(3) === 'P';
  const template = isIndividual
    ? MOCK_PAN_COMPREHENSIVE_INDIVIDUAL_PAYLOAD
    : MOCK_PAN_COMPREHENSIVE_COMPANY_PAYLOAD;
  const payload = JSON.parse(JSON.stringify(template));
  payload.data.pan_number = normalizedPan;
  return withMockSource(parsePanComprehensive(payload, normalizedPan, options));
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }

    if (Array.isArray(value) && value.length) {
      const nested = firstString(...value);
      if (nested) return nested;
    }
  }

  return null;
}

function firstObject(...values) {
  for (const value of values) {
    if (Array.isArray(value) && value[0] && typeof value[0] === 'object') {
      return value[0];
    }

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value;
    }
  }

  return {};
}

function extractRecord(payload) {
  if (!payload || typeof payload !== 'object') {
    return {};
  }

  if (payload.data && typeof payload.data === 'object') {
    return payload.data;
  }

  if (payload.result && typeof payload.result === 'object') {
    return payload.result;
  }

  return payload;
}

function parsePanToCin(payload, panNumber) {
  if (typeof payload?.result === 'string' && payload.result.trim()) {
    throw new AppError(payload.result.trim(), 422);
  }

  const record = extractRecord(payload);
  const detail = firstObject(record.cin_details, record.details, record.company_details);

  const cin = firstString(
    record.cin,
    record.cin_number,
    record.cin_list,
    detail.cin,
    detail.cin_number
  );

  const companyName = firstString(
    record.company_name,
    record.full_name,
    record.entity_name,
    detail.company_name,
    detail.entity_name,
    detail.full_name
  );

  if (!cin && !companyName) {
    throw new AppError(payload?.message || 'No company record found for this PAN', 422);
  }

  return {
    pan: panNumber,
    cin,
    companyName,
    companyType: firstString(record.company_type, detail.company_type),
    status: 'valid',
    source: 'surepass',
    clientId: record.client_id || null,
  };
}

function mapSurepassHttpStatus(statusCode) {
  if (statusCode === 400 || statusCode === 404 || statusCode === 422) {
    return statusCode;
  }

  if (statusCode === 429) {
    return 429;
  }

  if (statusCode === 504) {
    return 504;
  }

  return 502;
}

async function surepassRequest({ path, method = 'POST', body = undefined, errorMessage }) {
  const { baseUrl, token, timeoutMs } = getConfig();

  if (!token) {
    throw new AppError('Verification service is not configured', 503);
  }

  const controller = timeoutMs > 0 ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  let payload = null;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });

    payload = await response.json().catch(() => null);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AppError(errorMessage || 'Verification timed out. Please try again', 504);
    }

    console.error(`[surepass] ${path} failed host=${baseUrl} error=${error.message}`);
    throw new AppError(errorMessage || 'Unable to reach verification service', 502);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }

  const success =
    Boolean(payload?.success) ||
    payload?.status_code === 200 ||
    payload?.message_code === 'success' ||
    (payload?.kra_status !== undefined && Boolean(payload?.client_id));

  if (!response.ok || payload?.success === false || (payload && !success && !payload.data && !payload.result)) {
    throw new AppError(
      payload?.message || payload?.error || errorMessage || 'Verification failed',
      mapSurepassHttpStatus(response.status)
    );
  }

  return payload;
}

function getGateway() {
  return /sandbox/i.test(getConfig().baseUrl) ? 'sandbox' : 'production';
}

async function panToCin(panNumber) {
  if (canUseStub()) {
    return stubPanToCin(panNumber);
  }

  const payload = await surepassRequest({
    path: PAN_TO_CIN_PATH,
    body: { pan_number: panNumber },
    errorMessage: 'Unable to reach PAN verification service',
  });

  return parsePanToCin(payload, panNumber);
}

function parsePanVerify(payload, panNumber) {
  if (typeof payload?.result === 'string' && payload.result.trim()) {
    throw new AppError(payload.result.trim(), 422);
  }

  const record = extractRecord(payload);
  const fullName = firstString(
    record.full_name,
    record.name,
    record.registered_name,
    record.full_name_as_per_pan
  );

  if (!fullName && !record.pan_number && !record.pan) {
    throw new AppError(payload?.message || 'No individual record found for this PAN', 422);
  }

  const nameMatch =
    record.name_match === undefined && record.name_matched === undefined
      ? null
      : Boolean(record.name_match ?? record.name_matched);
  const dobVerified =
    record.dob_verified === undefined && record.dob_match === undefined
      ? null
      : Boolean(record.dob_verified ?? record.dob_match);

  if (nameMatch === false) {
    throw new AppError('PAN name does not match the provided full name', 422);
  }

  if (dobVerified === false) {
    throw new AppError('PAN date of birth does not match the provided DOB', 422);
  }

  return {
    pan: firstString(record.pan_number, record.pan, panNumber),
    fullName,
    dob: firstString(record.dob, record.date_of_birth),
    category: firstString(record.category, record.pan_type, 'Individual'),
    aadhaarLinked:
      record.aadhaar_linked === undefined ? null : Boolean(record.aadhaar_linked),
    nameMatch,
    dobVerified,
    status: firstString(record.status, 'valid'),
    source: 'surepass',
    clientId: record.client_id || null,
  };
}

function normalizeCompareName(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, ' ');
}

function normalizeCompareDate(value) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString().slice(0, 10);
}

function parsePanComprehensive(payload, panNumber, { fullName, dob } = {}) {
  if (typeof payload?.result === 'string' && payload.result.trim()) {
    throw new AppError(payload.result.trim(), 422);
  }

  const record = extractRecord(payload);
  const resolvedPan = firstString(record.pan_number, record.pan, panNumber);
  const fullNameFromApi = firstString(
    record.full_name,
    record.name,
    record.registered_name,
    record.full_name_as_per_pan
  );

  if (!fullNameFromApi && !resolvedPan) {
    throw new AppError(payload?.message || 'No PAN record found', 422);
  }

  const status = firstString(record.status, 'valid');
  if (status && status.toLowerCase() !== 'valid') {
    throw new AppError(`PAN status is ${status}`, 422);
  }

  const category = firstString(record.category, record.pan_type, 'individual');
  const { panType, panCategory } = resolvePanTypeFromCategory(category);
  const dobFromApi = normalizeCompareDate(firstString(record.dob, record.date_of_birth));

  if (fullName) {
    const providedName = normalizeCompareName(fullName);
    const apiName = normalizeCompareName(fullNameFromApi);

    if (providedName && apiName && providedName !== apiName) {
      throw new AppError('PAN name does not match the provided full name', 422);
    }
  }

  if (dob) {
    const providedDob = normalizeCompareDate(dob);
    if (providedDob && dobFromApi && providedDob !== dobFromApi) {
      throw new AppError('PAN date of birth does not match the provided DOB', 422);
    }
  }

  return {
    pan: resolvedPan,
    fullName: fullNameFromApi,
    dob: dobFromApi,
    category,
    panType,
    panCategory,
    companyName: panType === 'company' ? fullNameFromApi : null,
    cin: null,
    aadhaarLinked:
      record.aadhaar_linked === undefined ? null : Boolean(record.aadhaar_linked),
    status,
    lessInfo: record.less_info === undefined ? null : Boolean(record.less_info),
    source: 'surepass',
    clientId: record.client_id || null,
    raw: record,
  };
}

async function enrichCompanyPanWithCin(result) {
  if (result.panType !== 'company') {
    return result;
  }

  try {
    const cinDetails = await panToCin(result.pan);
    return {
      ...result,
      cin: cinDetails.cin || result.cin || null,
      companyName: cinDetails.companyName || result.companyName || result.fullName,
    };
  } catch (error) {
    return result;
  }
}

async function panComprehensiveVerify({ pan, fullName, dob }) {
  const normalizedPan = validatePan(pan);
  const options = { fullName, dob };

  let result;
  if (canUseStub()) {
    result = stubPanComprehensive(normalizedPan, options);
  } else {
    const payload = await surepassRequest({
      path: PAN_COMPREHENSIVE_PATH,
      body: { id_number: normalizedPan },
      errorMessage: 'Unable to reach PAN verification service',
    });

    result = parsePanComprehensive(payload, normalizedPan, options);
    result.source = 'surepass';
  }

  return enrichCompanyPanWithCin(result);
}

async function panVerify({ pan, fullName, dob }) {
  if (!pan) {
    throw new AppError('pan is required', 400);
  }

  if (!fullName) {
    throw new AppError('fullName is required for individual PAN verification', 400);
  }

  if (!dob) {
    throw new AppError('dob is required for individual PAN verification', 400);
  }

  if (canUseStub()) {
    return stubPanVerify({ pan, fullName, dob });
  }

  const payload = await surepassRequest({
    path: PAN_VERIFY_PATH,
    body: {
      id_number: pan,
      full_name: fullName,
      dob,
    },
    errorMessage: 'Unable to reach individual PAN verification service',
  });

  return parsePanVerify(payload, pan);
}

function emptyToNull(value) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text || text === '-' || text === '1800-01-01') return null;
  return text;
}

function stubCompanyDetails(cin) {
  const payload = JSON.parse(JSON.stringify(MOCK_COMPANY_DETAILS_PAYLOAD));
  payload.data.company_id = cin;
  payload.data.details.company_info.cin = cin;
  return withMockSource(parseCompanyDetails(payload, cin));
}

function parseCompanyDetails(payload, cin) {
  const record = extractRecord(payload);
  const details = firstObject(record.details);
  const info = firstObject(details.company_info, record.company_info);
  const rawDirectors = Array.isArray(details.directors) ? details.directors : [];
  const rawCharges = Array.isArray(details.charges) ? details.charges : [];

  const companyName = firstString(record.company_name, info.company_name);
  const companyId = firstString(record.company_id, info.cin, cin);

  if (!companyName && !companyId) {
    throw new AppError(payload?.message || 'No company record found for this CIN', 422);
  }

  return {
    clientId: record.client_id || null,
    companyId,
    companyType: firstString(record.company_type, info.company_category) || 'Company',
    companyName,
    companyInfo: {
      cin: firstString(info.cin, companyId, cin),
      rocCode: emptyToNull(info.roc_code),
      registrationNumber: emptyToNull(info.registration_number),
      companyCategory: emptyToNull(info.company_category),
      classOfCompany: emptyToNull(info.class_of_company),
      companySubCategory: emptyToNull(info.company_sub_category),
      authorizedCapital: emptyToNull(info.authorized_capital),
      paidUpCapital: emptyToNull(info.paid_up_capital),
      numberOfMembers: Number.isFinite(Number(info.number_of_members))
        ? Number(info.number_of_members)
        : null,
      dateOfIncorporation: emptyToNull(info.date_of_incorporation),
      registeredAddress: emptyToNull(info.registered_address),
      addressOtherThanRo: emptyToNull(info.address_other_than_ro),
      emailId: emptyToNull(info.email_id),
      listedStatus: emptyToNull(info.listed_status),
      activeCompliance: emptyToNull(info.active_compliance),
      suspendedAtStockExchange: emptyToNull(info.suspended_at_stock_exchange),
      lastAgmDate: emptyToNull(info.last_agm_date),
      lastBsDate: emptyToNull(info.last_bs_date),
      companyStatus: emptyToNull(info.company_status),
      statusUnderCirp: emptyToNull(info.status_under_cirp),
    },
    directors: rawDirectors.map((row) => ({
      din: emptyToNull(row.din_number || row.din),
      name: firstString(row.director_name, row.name),
      startDate: emptyToNull(row.start_date),
      endDate: emptyToNull(row.end_date),
      surrenderedDin: emptyToNull(row.surrendered_din),
    })).filter((row) => row.name),
    charges: rawCharges.map((row) => ({
      assetsUnderCharge: emptyToNull(row.assets_under_charge),
      chargeAmount: emptyToNull(row.charge_amount),
      dateOfCreation: emptyToNull(row.date_of_creation),
      dateOfModification: emptyToNull(row.date_of_modification),
      status: emptyToNull(row.status),
    })),
    source: 'surepass',
  };
}

async function companyDetails(cin) {
  if (canUseStub()) {
    return stubCompanyDetails(cin);
  }

  const payload = await surepassRequest({
    path: '/api/v1/corporate/company-details',
    body: { id_number: cin },
    errorMessage: 'Unable to reach company details service',
  });

  return parseCompanyDetails(payload, cin);
}

function stubDigilockerInitialize() {
  const record = extractRecord(MOCK_DIGILOCKER_INITIALIZE_PAYLOAD);
  return {
    clientId: record.client_id,
    token: record.token,
    url: record.url,
    expirySeconds: record.expiry_seconds,
    gateway: 'sandbox',
    source: 'mock',
  };
}

async function initializeDigilocker(options = {}) {
  if (canUseStub()) {
    return stubDigilockerInitialize();
  }

  const data = {
    signup_flow: true,
    skip_main_screen: Boolean(options.skipMainScreen),
  };

  if (options.logoUrl) data.logo_url = options.logoUrl;
  if (options.redirectUrl) data.redirect_url = options.redirectUrl;
  if (options.webhookUrl) data.webhook_url = options.webhookUrl;

  const payload = await surepassRequest({
    path: '/api/v1/digilocker/initialize',
    body: { data },
    errorMessage: 'Unable to start Digilocker verification',
  });

  const record = extractRecord(payload);

  if (!record.token && !record.url) {
    throw new AppError(payload?.message || 'Digilocker initialization failed', 502);
  }

  return {
    clientId: record.client_id || null,
    token: record.token || null,
    url: record.url || null,
    expirySeconds: record.expiry_seconds || null,
    gateway: getGateway(),
  };
}

function stubDownloadAadhaar(clientId) {
  return {
    clientId,
    fullName: 'Verified Representative',
    maskedAadhaar: 'XXXXXXXX1234',
    dob: '1990-01-01',
    gender: 'M',
    careOf: null,
    fullAddress: 'Mumbai, Maharashtra, IN',
    zip: '400001',
    address: {
      country: 'India',
      dist: 'Mumbai',
      state: 'Maharashtra',
      house: 'Mumbai',
      zip: '400001',
    },
    xmlUrl: null,
    source: 'mock',
  };
}

async function downloadAadhaar(clientId) {
  const normalizedClientId = String(clientId || '').trim();

  if (!normalizedClientId) {
    throw new AppError('Digilocker client_id is required', 400);
  }

  if (canUseStub()) {
    return stubDownloadAadhaar(normalizedClientId);
  }

  const payload = await surepassRequest({
    path: `/api/v1/digilocker/download-aadhaar/${encodeURIComponent(normalizedClientId)}`,
    method: 'GET',
    errorMessage: 'Unable to fetch Aadhaar from Digilocker',
  });

  const record = extractRecord(payload);
  const xml = record.aadhaar_xml_data && typeof record.aadhaar_xml_data === 'object'
    ? record.aadhaar_xml_data
    : {};
  const meta = record.digilocker_metadata && typeof record.digilocker_metadata === 'object'
    ? record.digilocker_metadata
    : {};

  const address =
    xml.address && typeof xml.address === 'object' && !Array.isArray(xml.address)
      ? xml.address
      : null;

  return {
    clientId: record.client_id || normalizedClientId,
    fullName: firstString(xml.full_name, meta.name),
    maskedAadhaar: firstString(xml.masked_aadhaar),
    dob: firstString(xml.dob, meta.dob),
    gender: firstString(xml.gender, meta.gender),
    careOf: firstString(xml.care_of, xml.father_name),
    fullAddress: firstString(xml.full_address),
    zip: firstString(xml.zip, address?.zip),
    address,
    xmlUrl: firstString(record.xml_url),
  };
}

const MOCK_BANK_VERIFY_PAYLOAD = {
  data: {
    client_id: 'bank_validation_mock_client',
    account_exists: true,
    upi_id: null,
    full_name: 'A YADAV',
    imps_ref_no: '506026134771',
    remarks: '',
    status: 'success',
    ifsc_details: {
      id: 0,
      ifsc: 'BARB0DAMOHA',
      micr: '123456789',
      iso3166: 'IN-UP',
      swift: null,
      bank: 'C Bank',
      bank_code: 'BARB',
      bank_name: 'C Bank',
      branch: 'DAMOHA',
      centre: 'DAMOHA',
      district: 'DAMOHA',
      state: 'MADHYA PRADESH',
      city: 'DAMOHA',
      address: 'DAMOHA',
      contact: '+911234567890',
      imps: true,
      rtgs: true,
      neft: true,
      upi: true,
      micr_check: true,
    },
  },
  status_code: 200,
  success: true,
  message: null,
  message_code: 'success',
};

const MOCK_PULL_KRA_PAYLOAD = {
  client_id: 'a1b2c3d4-5e6f-7g8h-9i0j-klmno123456',
  dob: '1990-01-15',
  pan_number: 'ABCPG1234H',
  kra_authority: 'CAMS',
  document_link: 'https://surepass.io/documents/kra/a1b2c3d4-5e6f-7g8h-9i0j-klmno123456',
  kra_status: true,
};

function parseBankVerify(payload, accountNumber, ifsc) {
  const record = extractRecord(payload);
  const ifscDetailsRaw = firstObject(record.ifsc_details);
  const accountExists = record.account_exists !== false;
  const status = firstString(record.status, 'success');

  if (!accountExists || String(status).toLowerCase() !== 'success') {
    throw new AppError(payload?.message || 'Bank account verification failed', 422);
  }

  return {
    accountNumber,
    ifsc: firstString(record.ifsc, ifscDetailsRaw.ifsc, ifsc),
    accountExists: true,
    fullName: firstString(record.full_name, record.name),
    upiId: firstString(record.upi_id),
    impsRefNo: firstString(record.imps_ref_no),
    remarks: firstString(record.remarks) || '',
    status: 'success',
    clientId: record.client_id || null,
    ifscDetails: Object.keys(ifscDetailsRaw).length
      ? {
          ifsc: firstString(ifscDetailsRaw.ifsc, ifsc),
          micr: firstString(ifscDetailsRaw.micr),
          bank: firstString(ifscDetailsRaw.bank, ifscDetailsRaw.bank_name),
          bankCode: firstString(ifscDetailsRaw.bank_code),
          branch: firstString(ifscDetailsRaw.branch),
          centre: firstString(ifscDetailsRaw.centre),
          district: firstString(ifscDetailsRaw.district),
          state: firstString(ifscDetailsRaw.state),
          city: firstString(ifscDetailsRaw.city),
          address: firstString(ifscDetailsRaw.address),
          contact: firstString(ifscDetailsRaw.contact),
          imps: Boolean(ifscDetailsRaw.imps),
          rtgs: Boolean(ifscDetailsRaw.rtgs),
          neft: Boolean(ifscDetailsRaw.neft),
          upi: Boolean(ifscDetailsRaw.upi),
        }
      : null,
    source: 'surepass',
  };
}

function stubBankVerify({ accountNumber, ifsc }) {
  const payload = JSON.parse(JSON.stringify(MOCK_BANK_VERIFY_PAYLOAD));
  if (ifsc) {
    payload.data.ifsc_details.ifsc = ifsc;
  }
  return withMockSource(parseBankVerify(payload, accountNumber, ifsc));
}

async function bankVerify({ accountNumber, ifsc }) {
  const normalizedAccount = String(accountNumber || '').replace(/\s+/g, '').trim();
  const normalizedIfsc = String(ifsc || '').trim().toUpperCase();

  if (!normalizedAccount) {
    throw new AppError('accountNumber is required', 400);
  }

  if (!normalizedIfsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizedIfsc)) {
    throw new AppError('Valid IFSC is required', 400);
  }

  if (canUseStub()) {
    return stubBankVerify({ accountNumber: normalizedAccount, ifsc: normalizedIfsc });
  }

  const payload = await surepassRequest({
    path: '/api/v1/bank-verification/',
    body: {
      id_number: normalizedAccount,
      ifsc: normalizedIfsc,
      ifsc_details: true,
    },
    errorMessage: 'Unable to reach bank verification service',
  });

  return parseBankVerify(payload, normalizedAccount, normalizedIfsc);
}

function parsePullKra(payload, pan, dob) {
  const record = extractRecord(payload);
  const kraStatus = record.kra_status === true || record.kra_status === 'true';

  if (!kraStatus && !firstString(record.client_id, record.document_link)) {
    throw new AppError(payload?.message || 'KRA pull failed for this PAN', 422);
  }

  return {
    pan: firstString(record.pan_number, pan),
    dob: firstString(record.dob, dob),
    kraAuthority: firstString(record.kra_authority),
    documentLink: firstString(record.document_link),
    kraStatus: Boolean(record.kra_status),
    clientId: firstString(record.client_id),
    source: 'surepass',
  };
}

function stubPullKra({ pan, dob }) {
  const payload = {
    ...MOCK_PULL_KRA_PAYLOAD,
    pan_number: pan,
    dob,
  };
  return withMockSource(parsePullKra(payload, pan, dob));
}

async function pullKra({ pan, dob }) {
  const normalizedPan = String(pan || '').trim().toUpperCase();
  const normalizedDob = String(dob || '').trim();

  if (!normalizedPan) {
    throw new AppError('pan is required for demat KRA verification', 400);
  }

  if (!normalizedDob) {
    throw new AppError('dob is required for demat KRA verification', 400);
  }

  if (canUseStub()) {
    return stubPullKra({ pan: normalizedPan, dob: normalizedDob });
  }

  const payload = await surepassRequest({
    path: '/api/v1/pull-kra/pull-kra',
    body: {
      id_number: normalizedPan,
      dob: normalizedDob,
    },
    errorMessage: 'Unable to reach KRA pull service',
  });

  return parsePullKra(payload, normalizedPan, normalizedDob);
}

module.exports = {
  panToCin,
  panVerify,
  panComprehensiveVerify,
  companyDetails,
  bankVerify,
  pullKra,
  initializeDigilocker,
  downloadAadhaar,
  getGateway,
  isSurepassMockEnabled,
  logSurepassMockWarning,
};
