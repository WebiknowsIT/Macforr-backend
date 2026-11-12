const db = require('../../config/db');
const { slugify } = require('../utils/slugify');

const AUTO_DESCRIPTION = 'Added automatically from MCA company details (CIN lookup).';

function cleanName(value) {
  const name = String(value || '').replace(/\s+/g, ' ').trim();
  return name && name !== '-' ? name.slice(0, 120) : null;
}

async function findByName(table, name, scope = {}) {
  return db(table)
    .where(scope)
    .whereNull('deleted_at')
    .whereRaw('LOWER(name) = ?', [name.toLowerCase()])
    .orderBy('id', 'asc')
    .first('id', 'slug');
}

/** Slug unique across all rows, including soft-deleted ones (the DB constraint covers them too). */
async function availableSlug(table, candidates) {
  for (const candidate of candidates) {
    if (candidate && !(await db(table).where({ slug: candidate }).first('id'))) {
      return candidate;
    }
  }

  const base = candidates.find(Boolean) || 'item';
  for (let counter = 2; ; counter += 1) {
    const slug = `${base}-${counter}`;
    if (!(await db(table).where({ slug }).first('id'))) {
      return slug;
    }
  }
}

async function findOrCreate(table, name, { scope = {}, slugCandidates }) {
  const existing = await findByName(table, name, scope);
  if (existing) return existing;

  const slug = await availableSlug(table, slugCandidates);
  try {
    const [row] = await db(table)
      .insert({
        ...scope,
        name,
        slug,
        description: AUTO_DESCRIPTION,
        display_order: 0,
        status: 'active',
        created_at: db.fn.now(),
        updated_at: db.fn.now(),
      })
      .returning(['id', 'slug']);
    return row;
  } catch (error) {
    // Another request created the same row at the same time.
    if (error.code === '23505') {
      const created = await findByName(table, name, scope);
      if (created) return created;
    }
    throw error;
  }
}

/**
 * Maps MCA company_category / company_sub_category to the corporate category and
 * subcategory masters, creating the master rows when they do not exist yet.
 */
async function resolveCompanyCategoryMasters({ companyCategory, companySubCategory }) {
  const categoryName = cleanName(companyCategory);
  if (!categoryName) {
    return { categoryId: null, subcategoryId: null };
  }

  const category = await findOrCreate('categories', categoryName, {
    slugCandidates: [slugify(categoryName)],
  });

  const subcategoryName = cleanName(companySubCategory);
  if (!subcategoryName) {
    return { categoryId: Number(category.id), subcategoryId: null };
  }

  const subcategory = await findOrCreate('subcategories', subcategoryName, {
    scope: { category_id: category.id },
    slugCandidates: [slugify(subcategoryName), slugify(`${category.slug}-${subcategoryName}`)],
  });

  return { categoryId: Number(category.id), subcategoryId: Number(subcategory.id) };
}

module.exports = {
  resolveCompanyCategoryMasters,
};
