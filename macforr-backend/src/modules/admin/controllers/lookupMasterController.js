function createLookupMasterController(service, label) {
  const { asyncHandler, buildRequestContext, parseId } = require('./shared');

  const index = asyncHandler(async (req, res) => {
    const data = await service.listItems({ query: req.query });

    res.json({
      success: true,
      message: `${label} list fetched successfully`,
      data,
    });
  });

  const options = asyncHandler(async (req, res) => {
    const data = await service.listActiveOptions(req.query);

    res.json({
      success: true,
      message: `${label} options fetched successfully`,
      data,
    });
  });

  const show = asyncHandler(async (req, res) => {
    const data = await service.getById(parseId(req.params.id, `${label} id`));

    res.json({
      success: true,
      message: `${label} details fetched successfully`,
      data,
    });
  });

  const store = asyncHandler(async (req, res) => {
    const data = await service.createItem({
      payload: req.body,
      actor: req.user,
      context: buildRequestContext(req),
    });

    res.status(201).json({
      success: true,
      message: `${label} created successfully`,
      data,
    });
  });

  const update = asyncHandler(async (req, res) => {
    const data = await service.updateItem({
      id: parseId(req.params.id, `${label} id`),
      payload: req.body,
      actor: req.user,
      context: buildRequestContext(req),
    });

    res.json({
      success: true,
      message: `${label} updated successfully`,
      data,
    });
  });

  const destroy = asyncHandler(async (req, res) => {
    await service.deleteItem({
      id: parseId(req.params.id, `${label} id`),
      actor: req.user,
      context: buildRequestContext(req),
    });

    res.json({
      success: true,
      message: `${label} deleted successfully`,
      data: [],
    });
  });

  return { index, options, show, store, update, destroy };
}

module.exports = { createLookupMasterController };
