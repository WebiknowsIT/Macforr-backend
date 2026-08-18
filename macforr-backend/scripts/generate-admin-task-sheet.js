/**
 * Generate full Admin API/UI task sheet Excel.
 * Run: node scripts/generate-admin-task-sheet.js
 */
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');

const rows = [
  // Auth
  ['Auth', 'Login', 'POST /api/admin/login', 'auth.controller', 'adminLogin', 'Done', 'Admin login with identifier + password'],
  ['Auth', 'Refresh Token', 'POST /api/admin/refresh-token', 'auth.controller', 'refreshToken', 'Done', 'Refresh access token'],
  ['Auth', 'Profile', 'GET /api/admin/profile', 'auth.controller', 'getProfile', 'Done', 'Logged-in admin profile'],
  ['Auth', 'Change Password', 'POST /api/admin/change-password', 'auth.controller', 'changePassword', 'Done', 'Change password for logged-in admin'],
  ['Auth', 'Logout', 'POST /api/admin/logout', 'auth.controller', 'logout', 'Done', 'Logout / token invalidate'],

  // Dashboard
  ['Dashboard', 'Overview', 'GET /api/admin/dashboard', 'dashboardController', 'index/default export', 'Done', 'Admin dashboard stats; UI wired at /dashboard'],

  // System Users (User menu)
  ['User / System Users', 'List', 'GET /api/admin/system-users', 'systemUsersController', 'index', 'Done', 'UI: /user'],
  ['User / System Users', 'Get by ID', 'GET /api/admin/system-users/:id', 'systemUsersController', 'show', 'Done', 'UI: /user/[id]/edit'],
  ['User / System Users', 'Create', 'POST /api/admin/system-users', 'systemUsersController', 'store', 'Done', 'UI: /user/add'],
  ['User / System Users', 'Update', 'PUT /api/admin/system-users/:id', 'systemUsersController', 'update', 'Done', 'UI: /user/[id]/edit'],
  ['User / System Users', 'Delete', 'DELETE /api/admin/system-users/:id', 'systemUsersController', 'destroy', 'Done', 'Soft delete system user'],

  // Corporates
  ['Corporates', 'Options', 'GET /api/admin/corporates/options', 'corporatesController', 'options', 'Done', 'Dropdown options'],
  ['Corporates', 'List', 'GET /api/admin/corporates', 'corporatesController', 'index', 'Done', 'UI: /corporates'],
  ['Corporates', 'Get by ID', 'GET /api/admin/corporates/:id', 'corporatesController', 'show', 'Done', 'UI: /corporates/[id] includes profile/holdings/docs'],
  ['Corporates', 'Update', 'PUT /api/admin/corporates/:id', 'corporatesController', 'update', 'Done', 'UI: /corporates/[id]/edit — profile fields editable; KYC docs read-only'],
  ['Corporates', 'Upload Document', 'POST /api/admin/corporates/:id/documents', 'corporatesController', 'uploadDocument', 'Done', 'Important PDF only; multi-upload allowed'],
  ['Corporates', 'Delete Document', 'DELETE /api/admin/corporates/:id/documents/:documentId', 'corporatesController', 'destroyDocument', 'Done', 'Soft-delete important docs only'],
  ['Corporates', 'Create Corporate', 'POST /api/admin/corporates', '—', '—', 'Not Started', 'No admin create API; corporates created via corporate signup'],

  // Investors
  ['Investors', 'List', 'GET /api/admin/investors', 'investorsController', 'index', 'Done', 'UI: /investors'],
  ['Investors', 'Get by ID', 'GET /api/admin/investors/:id', 'investorsController', 'show', 'Done', 'UI: /investors/[id]'],
  ['Investors', 'Update Investor', 'PUT /api/admin/investors/:id', '—', '—', 'Not Started', 'No admin update endpoint yet'],
  ['Investors', 'Create Investor', 'POST /api/admin/investors', '—', '—', 'Not Started', 'Created via investor signup'],

  // Masters - Sectors
  ['Unlisted Master', 'Sectors - Options', 'GET /api/admin/sectors/options', 'sectorsController', 'options', 'Done', ''],
  ['Unlisted Master', 'Sectors - List', 'GET /api/admin/sectors', 'sectorsController', 'index', 'Done', 'UI: /masters/sectors'],
  ['Unlisted Master', 'Sectors - Get', 'GET /api/admin/sectors/:id', 'sectorsController', 'show', 'Done', ''],
  ['Unlisted Master', 'Sectors - Create', 'POST /api/admin/sectors', 'sectorsController', 'store', 'Done', 'UI: /masters/sectors/add'],
  ['Unlisted Master', 'Sectors - Update', 'PUT /api/admin/sectors/:id', 'sectorsController', 'update', 'Done', 'UI: /masters/sectors/[id]/edit'],
  ['Unlisted Master', 'Sectors - Delete', 'DELETE /api/admin/sectors/:id', 'sectorsController', 'destroy', 'Done', ''],

  // Companies
  ['Unlisted Master', 'Companies - Options', 'GET /api/admin/companies/options', 'companiesController', 'options', 'Done', ''],
  ['Unlisted Master', 'Companies - List', 'GET /api/admin/companies', 'companiesController', 'index', 'Done', 'UI: /masters/companies'],
  ['Unlisted Master', 'Companies - Get', 'GET /api/admin/companies/:id', 'companiesController', 'show', 'Done', ''],
  ['Unlisted Master', 'Companies - Create', 'POST /api/admin/companies', 'companiesController', 'store', 'Done', 'UI: /masters/companies/add'],
  ['Unlisted Master', 'Companies - Update', 'PUT /api/admin/companies/:id', 'companiesController', 'update', 'Done', 'UI: /masters/companies/[id]/edit'],
  ['Unlisted Master', 'Companies - Delete', 'DELETE /api/admin/companies/:id', 'companiesController', 'destroy', 'Done', ''],
  ['Unlisted Master', 'Price History - List', 'GET /api/admin/companies/:id/price-history', 'companyPriceHistoryController', 'index', 'Done', 'Company price history list'],
  ['Unlisted Master', 'Price History - Upsert', 'PUT /api/admin/companies/:id/price-history', 'companyPriceHistoryController', 'upsert', 'Done', 'Upsert company price history'],

  // Unlisted Shares
  ['Unlisted Master', 'Shares - List', 'GET /api/admin/unlisted-shares', 'unlistedSharesController', 'index', 'Done', 'UI: /masters/unlisted-shares'],
  ['Unlisted Master', 'Shares - Get', 'GET /api/admin/unlisted-shares/:id', 'unlistedSharesController', 'show', 'Done', ''],
  ['Unlisted Master', 'Shares - Create', 'POST /api/admin/unlisted-shares', 'unlistedSharesController', 'store', 'Done', 'UI: /masters/unlisted-shares/add'],
  ['Unlisted Master', 'Shares - Update', 'PUT /api/admin/unlisted-shares/:id', 'unlistedSharesController', 'update', 'Done', 'UI: /masters/unlisted-shares/[id]/edit'],
  ['Unlisted Master', 'Shares - Delete', 'DELETE /api/admin/unlisted-shares/:id', 'unlistedSharesController', 'destroy', 'Done', ''],

  // Corporate Masters - Industries
  ['Corporate Masters', 'Industries - Options', 'GET /api/admin/industries/options', 'industriesController', 'options', 'Done', ''],
  ['Corporate Masters', 'Industries - List', 'GET /api/admin/industries', 'industriesController', 'index', 'Done', 'UI: /masters/industries'],
  ['Corporate Masters', 'Industries - Get', 'GET /api/admin/industries/:id', 'industriesController', 'show', 'Done', ''],
  ['Corporate Masters', 'Industries - Create', 'POST /api/admin/industries', 'industriesController', 'store', 'Done', 'UI: /masters/industries/add'],
  ['Corporate Masters', 'Industries - Update', 'PUT /api/admin/industries/:id', 'industriesController', 'update', 'Done', 'UI: /masters/industries/[id]/edit'],
  ['Corporate Masters', 'Industries - Delete', 'DELETE /api/admin/industries/:id', 'industriesController', 'destroy', 'Done', ''],

  // Sub Categories
  ['Corporate Masters', 'Sub Categories - Options', 'GET /api/admin/sub-categories/options', 'subCategoriesController', 'options', 'Done', ''],
  ['Corporate Masters', 'Sub Categories - List', 'GET /api/admin/sub-categories', 'subCategoriesController', 'index', 'Done', 'UI: /masters/sub-categories'],
  ['Corporate Masters', 'Sub Categories - Get', 'GET /api/admin/sub-categories/:id', 'subCategoriesController', 'show', 'Done', ''],
  ['Corporate Masters', 'Sub Categories - Create', 'POST /api/admin/sub-categories', 'subCategoriesController', 'store', 'Done', 'UI: /masters/sub-categories/add'],
  ['Corporate Masters', 'Sub Categories - Update', 'PUT /api/admin/sub-categories/:id', 'subCategoriesController', 'update', 'Done', 'UI: /masters/sub-categories/[id]/edit'],
  ['Corporate Masters', 'Sub Categories - Delete', 'DELETE /api/admin/sub-categories/:id', 'subCategoriesController', 'destroy', 'Done', ''],

  // Business Types
  ['Corporate Masters', 'Business Types - Options', 'GET /api/admin/business-types/options', 'businessTypesController', 'options', 'Done', ''],
  ['Corporate Masters', 'Business Types - List', 'GET /api/admin/business-types', 'businessTypesController', 'index', 'Done', 'UI: /masters/business-types'],
  ['Corporate Masters', 'Business Types - Get', 'GET /api/admin/business-types/:id', 'businessTypesController', 'show', 'Done', ''],
  ['Corporate Masters', 'Business Types - Create', 'POST /api/admin/business-types', 'businessTypesController', 'store', 'Done', 'UI: /masters/business-types/add'],
  ['Corporate Masters', 'Business Types - Update', 'PUT /api/admin/business-types/:id', 'businessTypesController', 'update', 'Done', 'UI: /masters/business-types/[id]/edit'],
  ['Corporate Masters', 'Business Types - Delete', 'DELETE /api/admin/business-types/:id', 'businessTypesController', 'destroy', 'Done', ''],

  // Coverages
  ['Corporate Masters', 'Coverages - Options', 'GET /api/admin/coverages/options', 'coveragesController', 'options', 'Done', ''],
  ['Corporate Masters', 'Coverages - List', 'GET /api/admin/coverages', 'coveragesController', 'index', 'Done', 'UI: /masters/coverages'],
  ['Corporate Masters', 'Coverages - Get', 'GET /api/admin/coverages/:id', 'coveragesController', 'show', 'Done', ''],
  ['Corporate Masters', 'Coverages - Create', 'POST /api/admin/coverages', 'coveragesController', 'store', 'Done', 'UI: /masters/coverages/add'],
  ['Corporate Masters', 'Coverages - Update', 'PUT /api/admin/coverages/:id', 'coveragesController', 'update', 'Done', 'UI: /masters/coverages/[id]/edit'],
  ['Corporate Masters', 'Coverages - Delete', 'DELETE /api/admin/coverages/:id', 'coveragesController', 'destroy', 'Done', ''],

  // Transactions
  ['Transactions', 'List', 'GET /api/admin/transactions', 'transactionsController', 'index', 'Done', 'UI: /transactions'],
  ['Transactions', 'Get by ID', 'GET /api/admin/transactions/:id', 'transactionsController', 'show', 'Done', 'UI: /transactions/[id]'],
  ['Transactions', 'Update / Refund', 'PUT /api/admin/transactions/:id', '—', '—', 'Not Started', 'No update/refund admin API yet'],

  // Investments (UI exists, check API)
  ['Investments', 'List / Manage', '—', '—', '—', 'UI Only / Mock', 'UI page /investments exists; no dedicated admin investments controller in admin.routes.js'],

  // Loans
  ['Loan Management', 'Products - List', 'GET /api/admin/loans', 'loansController', 'index', 'Done', 'UI: /loan-management — live API (not mock)'],
  ['Loan Management', 'Products - Upload Logo', 'POST /api/admin/loans/upload', 'loansController', 'uploadImage', 'Done', 'JPEG/PNG only; max 2MB; max 1024x1024; stored in uploads/loans'],
  ['Loan Management', 'Products - Get', 'GET /api/admin/loans/:id', 'loansController', 'show', 'Done', 'UI: /loan-management/[id]'],
  ['Loan Management', 'Products - Create', 'POST /api/admin/loans', 'loansController', 'store', 'Done', 'UI: /loan-management/add with logo upload'],
  ['Loan Management', 'Products - Update', 'PUT /api/admin/loans/:id', 'loansController', 'update', 'Done', 'UI: /loan-management/[id]/edit; replaces/deletes old logo file'],
  ['Loan Management', 'Products - Delete', 'DELETE /api/admin/loans/:id', 'loansController', 'destroy', 'Done', 'Soft-delete + removes local logo file'],
  ['Loan Management', 'Applications - List', 'GET /api/admin/loan-applications', 'loansController', 'listApplications', 'Done', 'UI: /loan-management/applications'],
  ['Loan Management', 'Applications - Get', 'GET /api/admin/loan-applications/:id', 'loansController', 'showApplication', 'Done', 'UI: /loan-management/applications/[id]'],
  ['Loan Management', 'Applications - Update Status', 'PUT /api/admin/loan-applications/:id/status', 'loansController', 'updateApplicationStatus', 'Done', 'Approve / under_review / reject / disbursed'],

  // Corporate Cards
  ['Corporate Cards', 'Options', 'GET /api/admin/corporate-cards/options', 'corporateCardsController', 'options', 'Done', ''],
  ['Corporate Cards', 'List', 'GET /api/admin/corporate-cards', 'corporateCardsController', 'index', 'Done', 'UI: /corporate-cards'],
  ['Corporate Cards', 'Upload Image', 'POST /api/admin/corporate-cards/upload', 'corporateCardsController', 'uploadImage', 'Done', 'Card/logo image upload'],
  ['Corporate Cards', 'Get by ID', 'GET /api/admin/corporate-cards/:id', 'corporateCardsController', 'show', 'Done', ''],
  ['Corporate Cards', 'Card Applications', 'GET /api/admin/corporate-cards/:id/applications', 'corporateCardsController', 'listCardApplications', 'Done', 'Apps for one card'],
  ['Corporate Cards', 'Create', 'POST /api/admin/corporate-cards', 'corporateCardsController', 'store', 'Done', 'UI: /corporate-cards/add'],
  ['Corporate Cards', 'Update', 'PUT /api/admin/corporate-cards/:id', 'corporateCardsController', 'update', 'Done', 'UI: /corporate-cards/[id]/edit'],
  ['Corporate Cards', 'Delete', 'DELETE /api/admin/corporate-cards/:id', 'corporateCardsController', 'destroy', 'Done', ''],
  ['Corporate Cards', 'Applications - List', 'GET /api/admin/corporate-card-applications', 'corporateCardsController', 'listApplications', 'Done', 'UI: /corporate-cards/applications'],
  ['Corporate Cards', 'Applications - Get', 'GET /api/admin/corporate-card-applications/:id', 'corporateCardsController', 'showApplication', 'Done', 'UI: /corporate-cards/applications/[id]'],
  ['Corporate Cards', 'Applications - Review', 'PUT /api/admin/corporate-card-applications/:id/review', 'corporateCardsController', 'reviewApplication', 'Done', 'Review/assign/reject'],

  // Insights
  ['Insights', 'List', 'GET /api/admin/insights', 'insightsController', 'index', 'Done', 'UI: /insights'],
  ['Insights', 'Get', 'GET /api/admin/insights/:id', 'insightsController', 'show', 'Done', ''],
  ['Insights', 'Create', 'POST /api/admin/insights', 'insightsController', 'store', 'Done', 'UI: /insights/add'],
  ['Insights', 'Update', 'PUT /api/admin/insights/:id', 'insightsController', 'update', 'Done', 'UI: /insights/[id]/edit'],
  ['Insights', 'Delete', 'DELETE /api/admin/insights/:id', 'insightsController', 'destroy', 'Done', ''],

  // Reels (API exists; dedicated admin UI page may be limited)
  ['Reels', 'List', 'GET /api/admin/reels', 'reelsController', 'index', 'API Done / UI Partial', 'Backend CRUD ready; no dedicated sidebar menu page found'],
  ['Reels', 'Get', 'GET /api/admin/reels/:id', 'reelsController', 'show', 'API Done / UI Partial', ''],
  ['Reels', 'Create', 'POST /api/admin/reels', 'reelsController', 'store', 'API Done / UI Partial', ''],
  ['Reels', 'Update', 'PUT /api/admin/reels/:id', 'reelsController', 'update', 'API Done / UI Partial', ''],
  ['Reels', 'Delete', 'DELETE /api/admin/reels/:id', 'reelsController', 'destroy', 'API Done / UI Partial', ''],

  // Compliance - gaps
  ['Compliance', 'Approve Corporate - List', '—', '—', '—', 'UI Only / Partial', 'UI: /compliance/approve-companies — needs dedicated admin review APIs if not using corporates list'],
  ['Compliance', 'Approve Corporate - Detail', '—', '—', '—', 'UI Only / Partial', 'UI: /compliance/approve-companies/[id]'],
  ['Compliance', 'KYC Management - List', '—', '—', '—', 'Not Started', 'UI: /compliance/kyc — no dedicated admin KYC list controller in admin.routes.js'],
  ['Compliance', 'KYC Management - Detail/Review', '—', '—', '—', 'Not Started', 'UI: /compliance/kyc/[id] + /verify-kyc'],
  ['Compliance', 'AML', '—', '—', '—', 'UI Only / Mock', 'UI: /compliance/aml — no admin AML API'],

  // Announcements
  ['Manage Announcements', 'List / CRUD', '—', '—', '—', 'UI Only / Mock', 'UI uses lib/announcement-data mock; no admin announcements routes'],

  // Subscription
  ['Subscription', 'List / Detail', '—', '—', '—', 'UI Only / Mock', 'UI uses lib/subscription-data; no admin subscription controller'],

  // Refer & Earn
  ['Refer & Earn Reports', 'List / Detail', '—', '—', '—', 'UI Only / Mock', 'UI uses lib/refer-earn-data; no admin refer-earn controller'],

  // Support
  ['Support', 'Tickets List / Detail / Reply', '—', '—', '—', 'UI Only / Mock', 'UI uses lib/support-data; no admin support tickets controller'],

  // Service Management
  ['Service Management', 'Services', '—', '—', '—', 'UI Only / Mock', 'UI: /service-management — local/static content'],

  // Settings / Integrations / Analytics / Audit / RBAC / Orders / Notifications
  ['Settings', 'Roles & Permissions / Fees / Limits / DLT / API Keys', '—', '—', '—', 'UI Only / Not Wired', 'Pages under /settings/* — no matching admin.routes entries'],
  ['Integrations', 'API Configs / Sync Logs / Error Logs', '—', '—', '—', 'UI Only / Not Wired', 'Pages under /integrations/*'],
  ['Analytics', 'Analytics / Analytic Dashboard', '—', '—', '—', 'UI Only / Mock', 'Pages /analytics and /analytic-dashboard with static charts'],
  ['Audit Logs', 'List', '—', '—', '—', 'Not Started', 'Sidebar item for superadmin; no GET /admin/audit route (audit_logs used internally)'],
  ['Orders', 'Admin Orders', '—', '—', '—', 'Not Started', 'UI page /orders exists; order APIs are corporate-side today'],
  ['Notifications', 'Admin Notifications', '—', '—', '—', 'Not Started', 'UI page /notifications; no admin notifications CRUD in admin.routes'],
  ['RBAC', 'Roles / Permissions / Overrides', 'Admin BFF /api/admin/rbac/*', '—', '—', 'Partial', 'Admin Next BFF routes exist under app/api/admin/rbac; backend admin.routes.js has no RBAC CRUD — verify/wire backend'],
];

const headers = ['Module', 'Submodule', 'Route', 'Controller Name', 'Method', 'Status', 'Remark'];

const sheetData = [headers, ...rows];

const wb = XLSX.utils.book_new();
const ws = XLSX.utils.aoa_to_sheet(sheetData);

ws['!cols'] = [
  { wch: 22 },
  { wch: 34 },
  { wch: 62 },
  { wch: 32 },
  { wch: 28 },
  { wch: 22 },
  { wch: 72 },
];

XLSX.utils.book_append_sheet(wb, ws, 'Admin Task Sheet');

// Summary sheet
const statusCounts = {};
for (const row of rows) {
  const status = row[5];
  statusCounts[status] = (statusCounts[status] || 0) + 1;
}

const summary = [
  ['Metric', 'Value'],
  ['Generated At', new Date().toISOString()],
  ['Total Tasks / Endpoints', rows.length],
  ...Object.entries(statusCounts).map(([k, v]) => [`Status: ${k}`, v]),
  [],
  ['Status Legend', 'Meaning'],
  ['Done', 'Backend API + Admin UI wired and usable'],
  ['API Done / UI Partial', 'Backend ready; admin UI incomplete or missing menu'],
  ['UI Only / Mock', 'Admin UI uses local mock data; backend API missing'],
  ['UI Only / Not Wired', 'UI pages exist but not connected to backend'],
  ['UI Only / Partial', 'UI exists; may reuse other APIs or needs dedicated flow'],
  ['Partial', 'Some pieces exist (e.g. BFF only) — needs completion'],
  ['Not Started', 'Planned/needed; no dedicated implementation yet'],
];

const ws2 = XLSX.utils.aoa_to_sheet(summary);
ws2['!cols'] = [{ wch: 28 }, { wch: 70 }];
XLSX.utils.book_append_sheet(wb, ws2, 'Summary');

const outDir = path.join(__dirname, '..', 'docs');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

const outPath = path.join(outDir, 'Macforr_Admin_Full_Task_Sheet.xlsx');
XLSX.writeFile(wb, outPath);
console.log(`Created: ${outPath}`);
console.log(`Rows: ${rows.length}`);
console.log('Status counts:', statusCounts);
