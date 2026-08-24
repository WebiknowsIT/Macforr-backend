import type { LookupMasterConfig } from '@/components/LookupMasterListPage'

export const categoriesMasterConfig: LookupMasterConfig = {
  resource: 'categories',
  title: 'Industry Categories',
  singular: 'Industry Category',
  listPath: '/masters/categories',
}

export const industriesMasterConfig = categoriesMasterConfig

export const subcategoriesMasterConfig: LookupMasterConfig = {
  resource: 'subcategories',
  title: 'Sub Industry Categories',
  singular: 'Sub Industry Category',
  listPath: '/masters/subcategories',
  showCategory: true,
}

export const subCategoriesMasterConfig = subcategoriesMasterConfig

export const businessTypesMasterConfig: LookupMasterConfig = {
  resource: 'business-types',
  title: 'Business Types',
  singular: 'Business Type',
  listPath: '/masters/business-types',
}

export const statesMasterConfig: LookupMasterConfig = {
  resource: 'states',
  title: 'States',
  singular: 'State',
  listPath: '/masters/states',
}

export const citiesMasterConfig: LookupMasterConfig = {
  resource: 'cities',
  title: 'Cities',
  singular: 'City',
  listPath: '/masters/cities',
  showState: true,
}

export const coveragesMasterConfig = citiesMasterConfig
