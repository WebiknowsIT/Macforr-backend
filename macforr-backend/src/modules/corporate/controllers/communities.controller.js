const asyncHandler = require('../../../shared/utils/asyncHandler');
const communitiesService = require('../services/communities.service');
const {
  pickCommunityAttachmentFile,
  pickCommunityImageFile,
} = require('../../../shared/middlewares/upload.middleware');

const createCommunity = asyncHandler(async (req, res) => {
  const data = await communitiesService.createCommunity({
    userId: req.user.id,
    payload: req.body,
    imageFile: pickCommunityImageFile(req),
  });

  res.status(201).json({
    success: true,
    message: 'Community created successfully',
    data,
  });
});

const listCommunities = asyncHandler(async (req, res) => {
  const data = await communitiesService.listCommunities({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Communities fetched successfully',
    data,
  });
});

const getCommunity = asyncHandler(async (req, res) => {
  const data = await communitiesService.getCommunity({
    userId: req.user.id,
    communityId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Community fetched successfully',
    data,
  });
});

const listMembers = asyncHandler(async (req, res) => {
  const data = await communitiesService.listMembers({
    userId: req.user.id,
    communityId: req.params.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Community members fetched successfully',
    data,
  });
});

const listMemberCandidates = asyncHandler(async (req, res) => {
  const data = await communitiesService.listMemberCandidates({
    userId: req.user.id,
    communityId: req.params.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Member candidates fetched successfully',
    data,
  });
});

const addMembers = asyncHandler(async (req, res) => {
  const data = await communitiesService.addMembers({
    userId: req.user.id,
    communityId: req.params.id,
    payload: req.body,
  });

  res.status(201).json({
    success: true,
    message: data.message || 'Members added successfully',
    data,
  });
});

const addAdmins = asyncHandler(async (req, res) => {
  const data = await communitiesService.addAdmins({
    userId: req.user.id,
    communityId: req.params.id,
    payload: req.body,
  });

  res.status(201).json({
    success: true,
    message: data.message || 'Community admins added successfully',
    data,
  });
});

const removeMember = asyncHandler(async (req, res) => {
  const data = await communitiesService.removeMember({
    userId: req.user.id,
    communityId: req.params.id,
    memberCorporateId: req.params.corporateId,
  });

  res.json({
    success: true,
    message: 'Member removed successfully',
    data,
  });
});

const createPost = asyncHandler(async (req, res) => {
  const data = await communitiesService.createPost({
    userId: req.user.id,
    communityId: req.params.id,
    payload: req.body,
    file: pickCommunityAttachmentFile(req) || req.file,
    req,
  });

  res.status(201).json({
    success: true,
    message: 'Announcement posted successfully',
    data,
  });
});

const listPosts = asyncHandler(async (req, res) => {
  const data = await communitiesService.listPosts({
    userId: req.user.id,
    communityId: req.params.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Community posts fetched successfully',
    data,
  });
});

const markRead = asyncHandler(async (req, res) => {
  const data = await communitiesService.markRead({
    userId: req.user.id,
    communityId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Community chat marked as read',
    data,
  });
});

const deletePost = asyncHandler(async (req, res) => {
  const data = await communitiesService.deletePost({
    userId: req.user.id,
    communityId: req.params.id,
    postId: req.params.postId,
  });

  res.json({
    success: true,
    message: 'Post deleted successfully',
    data,
  });
});

module.exports = {
  addAdmins,
  addMembers,
  createCommunity,
  createPost,
  deletePost,
  getCommunity,
  listCommunities,
  listMemberCandidates,
  listMembers,
  listPosts,
  markRead,
  removeMember,
};
