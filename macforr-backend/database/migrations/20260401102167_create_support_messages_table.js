exports.up = function (knex) {
  return knex.schema.createTable('support_messages', (table) => {
    table.bigIncrements('id').primary();

    // 🔗 Ticket reference
    table.bigInteger('ticket_id')
      .notNullable()
      .references('id')
      .inTable('support_tickets')
      .onDelete('CASCADE');

    // 👤 Sender
    table.bigInteger('sender_id')
      .notNullable()
      .references('id')
      .inTable('users');

    // 👤 Receiver (optional)
    table.bigInteger('receiver_id')
      .nullable()
      .references('id')
      .inTable('users');

    // 💬 Message
    table.text('message').notNullable();

    // 📎 Attachment
    table.string('attachment_url').nullable();

    // 👁️ Seen status
    table.boolean('is_seen').defaultTo(false);

    // 🧾 Audit
    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['ticket_id']);
    table.index(['sender_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('support_messages');
};