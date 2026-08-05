exports.seed = async function (knex) {
  const corporates = await knex('corporates')
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .select('id');

  if (!corporates.length) {
    return;
  }

  const samples = [
    {
      video_uri: 'https://lorem.video/720p',
      sponsored: true,
    },
    {
      video_uri: 'https://lorem.video/720p_h264_10s',
      sponsored: false,
    },
    {
      video_uri: 'https://lorem.video/cat_128kbps',
      sponsored: false,
    },
  ];

  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    const corporate = corporates[index % corporates.length];

    const existing = await knex('reels')
      .where({
        corporate_id: corporate.id,
        video_uri: sample.video_uri,
      })
      .whereNull('deleted_at')
      .first();

    if (existing) {
      await knex('reels')
        .where({ id: existing.id })
        .update({
          sponsored: sample.sponsored,
          status: 'active',
          deleted_at: null,
          updated_at: knex.fn.now(),
        });
    } else {
      await knex('reels').insert({
        corporate_id: corporate.id,
        video_uri: sample.video_uri,
        sponsored: sample.sponsored,
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
    }
  }
};
