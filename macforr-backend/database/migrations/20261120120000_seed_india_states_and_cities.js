/**
 * Seed all Indian states/UTs and their cities into masters.
 * Idempotent upsert by slug so it is safe to re-run on local + server.
 *
 * Data: database/data/india-states-cities.json
 * Source: dr5hn/countries-states-cities-database (India, 36 states/UTs + cities)
 */
const path = require('path');
const fs = require('fs');

const DATA_PATH = path.join(__dirname, '..', 'data', 'india-states-cities.json');
const BATCH_SIZE = 200;

function loadIndiaDataset() {
  if (!fs.existsSync(DATA_PATH)) {
    throw new Error(`Missing India geography data file: ${DATA_PATH}`);
  }

  const payload = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  if (!Array.isArray(payload.states) || payload.states.length === 0) {
    throw new Error('India geography data file has no states');
  }

  return payload;
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

async function upsertState(knex, state, now) {
  const existing = await knex('states').where({ slug: state.slug }).first();

  if (existing) {
    await knex('states')
      .where({ id: existing.id })
      .update({
        name: state.name,
        display_order: state.display_order,
        status: 'active',
        deleted_at: null,
        updated_at: now,
        description: state.code
          ? `ISO state code: ${state.code}`
          : existing.description,
      });
    return existing.id;
  }

  const inserted = await knex('states')
    .insert({
      name: state.name,
      slug: state.slug,
      description: state.code ? `ISO state code: ${state.code}` : null,
      display_order: state.display_order,
      status: 'active',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    })
    .returning('id');

  return Number(inserted[0]?.id || inserted[0]);
}

exports.up = async function (knex) {
  if (!(await knex.schema.hasTable('states'))) {
    throw new Error('states table does not exist — run earlier migrations first');
  }
  if (!(await knex.schema.hasTable('cities'))) {
    throw new Error('cities table does not exist — run earlier migrations first');
  }

  const dataset = loadIndiaDataset();
  const now = knex.fn.now();
  const stateIdBySlug = {};

  for (const state of dataset.states) {
    stateIdBySlug[state.slug] = await upsertState(knex, state, now);
  }

  const existingCities = await knex('cities').select('id', 'slug');
  const existingBySlug = new Map(
    existingCities.map((row) => [row.slug, row.id])
  );

  const toInsert = [];
  const toUpdate = [];

  for (const state of dataset.states) {
    const stateId = stateIdBySlug[state.slug];
    if (!stateId) continue;

    for (const city of state.cities || []) {
      const row = {
        name: city.name,
        slug: city.slug,
        state_id: stateId,
        display_order: city.display_order || 0,
        status: 'active',
        deleted_at: null,
        updated_at: now,
      };

      if (existingBySlug.has(city.slug)) {
        toUpdate.push({ id: existingBySlug.get(city.slug), ...row });
      } else {
        toInsert.push({
          ...row,
          description: null,
          created_at: now,
        });
      }
    }
  }

  for (const batch of chunk(toUpdate, BATCH_SIZE)) {
    await Promise.all(
      batch.map((row) =>
        knex('cities')
          .where({ id: row.id })
          .update({
            name: row.name,
            state_id: row.state_id,
            display_order: row.display_order,
            status: row.status,
            deleted_at: null,
            updated_at: now,
          })
      )
    );
  }

  for (const batch of chunk(toInsert, BATCH_SIZE)) {
    await knex('cities').insert(batch);
  }

  console.log(
    `[seed_india_states_and_cities] states=${dataset.states.length} cities_insert=${toInsert.length} cities_update=${toUpdate.length}`
  );
};

exports.down = async function (knex) {
  if (
    !(await knex.schema.hasTable('states')) ||
    !(await knex.schema.hasTable('cities'))
  ) {
    return;
  }

  const dataset = loadIndiaDataset();
  const citySlugs = dataset.states.flatMap((state) =>
    (state.cities || []).map((city) => city.slug)
  );
  const stateSlugs = dataset.states.map((state) => state.slug);

  for (const batch of chunk(citySlugs, 500)) {
    await knex('cities').whereIn('slug', batch).del();
  }

  // Only remove seed states that no longer have cities attached.
  for (const batch of chunk(stateSlugs, 100)) {
    const states = await knex('states').whereIn('slug', batch).select('id', 'slug');
    for (const state of states) {
      const linked = await knex('cities').where({ state_id: state.id }).first();
      if (!linked) {
        await knex('states').where({ id: state.id }).del();
      }
    }
  }
};
