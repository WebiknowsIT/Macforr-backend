import type { LookupMasterConfig } from '@/components/LookupMasterListPage'

export const industriesMasterConfig: LookupMasterConfig = {
  resource: 'industries',
  title: 'Industries',
  singular: 'Industry',
  listPath: '/masters/industries',
}

export const subCategoriesMasterConfig: LookupMasterConfig = {
  resource: 'sub-categories',
  title: 'Sub Categories',
  singular: 'Sub Category',
  listPath: '/masters/sub-categories',
  showIndustry: true,
}

export const businessTypesMasterConfig: LookupMasterConfig = {
  resource: 'business-types',
  title: 'Business Types',
  singular: 'Business Type',
  listPath: '/masters/business-types',
}

export const coveragesMasterConfig: LookupMasterConfig = {
  resource: 'coverages',
  title: 'Coverages',
  singular: 'Coverage',
  listPath: '/masters/coverages',
}
