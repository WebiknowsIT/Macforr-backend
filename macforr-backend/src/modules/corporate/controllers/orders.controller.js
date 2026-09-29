const asyncHandler = require('../../../shared/utils/asyncHandler');
const { getPublicBaseUrl } = require('../../../shared/middlewares/upload.middleware');
const ordersService = require('../services/orders.service');

const getSummary = asyncHandler(async (req, res) => {
  const data = await ordersService.getSummary({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Orders summary fetched successfully',
    data,
  });
});

const listOrders = asyncHandler(async (req, res) => {
  const data = await ordersService.listOrders({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Orders fetched successfully',
    data,
  });
});

const getOrder = asyncHandler(async (req, res) => {
  const publicBaseUrl = getPublicBaseUrl(req);
  const { orderKey, serviceType, id } = req.params;

  const data = orderKey
    ? await ordersService.getOrderByKey({
        userId: req.user.id,
        orderKey,
        publicBaseUrl,
      })
    : await ordersService.getOrderDetail({
        userId: req.user.id,
        serviceType: serviceType || req.query.serviceType,
        applicationId: id,
        publicBaseUrl,
      });

  res.json({
    success: true,
    message: 'Order details fetched successfully',
    data,
  });
});

const listDocuments = asyncHandler(async (req, res) => {
  const data = await ordersService.listOrderDocuments({
    userId: req.user.id,
    serviceType: req.params.serviceType,
    applicationId: req.params.id,
    publicBaseUrl: getPublicBaseUrl(req),
  });

  res.json({
    success: true,
    message: 'Order documents fetched successfully',
    data,
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const data = await ordersService.uploadOrderDocument({
    userId: req.user.id,
    serviceType: req.params.serviceType,
    applicationId: req.params.id,
    documentKey: req.body.documentKey || req.body.key,
    file: req.file,
    publicBaseUrl: getPublicBaseUrl(req),
  });

  res.status(201).json({
    success: true,
    message: 'Document uploaded successfully',
    data,
  });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const data = await ordersService.cancelOrder({
    userId: req.user.id,
    orderKey: req.params.orderKey,
    serviceType: req.params.serviceType,
    applicationId: req.params.id,
    payload: req.body || {},
    context: {
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || null,
    },
  });

  res.json({
    success: true,
    message: 'Order cancelled successfully',
    data,
  });
});

const submitDocuments = asyncHandler(async (req, res) => {
  const data = await ordersService.submitOrderDocuments({
    userId: req.user.id,
    serviceType: req.params.serviceType,
    applicationId: req.params.id,
    publicBaseUrl: getPublicBaseUrl(req),
  });

  res.json({
    success: true,
    message: data.message || 'Documents submitted successfully',
    data,
  });
});

module.exports = {
  getSummary,
  listOrders,
  getOrder,
  cancelOrder,
  listDocuments,
  uploadDocument,
  submitDocuments,
};
