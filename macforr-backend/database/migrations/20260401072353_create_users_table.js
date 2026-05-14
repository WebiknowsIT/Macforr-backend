exports.up = function (knex) {
  return knex.schema.createTable("users", (table) => {
    table.bigIncrements("id").primary();

    table.string("name").notNullable();
    table.string("email").notNullable();
    table.string("phone").notNullable();
    table.string("password").notNullable();

    table
      .enu("role", [
        "superadmin",
        "admin",
        'corporate_admin',
        'investor_admin',
        "corporate",
        "investor",
        "support_manager",
      ])
      .notNullable();

    table.enu('status', ['active', 'inactive', 'blocked', 'pending']);

    table.timestamps(true, true);

    table.bigInteger("created_by").references("id").inTable("users").nullable();
    table.bigInteger("updated_by").references("id").inTable("users").nullable();

    table.timestamp("deleted_at").nullable();

    table.index(["email"]);
    table.index(["role"]);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable("users");
};
