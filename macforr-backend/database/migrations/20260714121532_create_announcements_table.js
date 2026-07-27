/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
    return knex.schema.createTable('manage_announcements', (table) => {
        table.bigIncrements('id').primary();
        table.string('title', 255).notNullable();
        table.text('message').nullable();
        table.string('category', 255).nullable();
        table.string('audience', 255).nullable();
        table.enu('status', ['draft', 'scheduled', 'active']).notNullable().defaultTo('draft');
        table
            .bigInteger('created_by')
            .unsigned()
            .nullable()
            .references('id')
            .inTable('users');

        table
        .bigInteger('updated_by')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users');

        table.timestamps(true, true);

        table.timestamp('deleted_at').nullable();
   });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
    return knex.schema.dropTableIfExists('manage_announcements');
};
