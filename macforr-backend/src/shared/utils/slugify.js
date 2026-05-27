function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function uniqueSlug(db, table, baseSlug, excludeId = null) {
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    let query = db(table).where({ slug }).whereNull('deleted_at');

    if (excludeId) {
      query = query.andWhereNot('id', excludeId);
    }

    const existing = await query.first();

    if (!existing) {
      return slug;
    }

    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
}

module.exports = {
  slugify,
  uniqueSlug,
};
