const CREATIVE_TYPES = ['image', 'video'];
const VISIBILITY_SCOPES = [
  { key: 'public', label: 'Visible in Sponsored feed' },
  { key: 'community', label: 'Visible inside community only' },
];
const BUSINESS_TYPE_TARGETS = [
  { key: 'goods', label: 'Goods' },
  { key: 'services', label: 'Services' },
  { key: 'both', label: 'Both' },
];
const DESCRIPTION_MAX_LENGTH = 120;
/** Max reel video playback length (seconds). */
const VIDEO_MAX_DURATION_SECONDS = 120;
const DEFAULT_DAILY_BUDGET = 499;
const DEFAULT_DURATION_DAYS = 7;
const DURATION_PRESETS = [1, 3, 7, 14];
const CAMPAIGN_STATUSES = ['draft', 'pending_review', 'active', 'completed', 'cancelled'];
const PLATFORM_FEE = 100;
const GST_RATE = 0.18;
const PAYMENT_STATUSES = ['pending', 'paid', 'failed'];
const REEL_REPORT_DESCRIPTION_MAX_LENGTH = 500;
const REEL_REPORT_REASONS = [
  {
    key: 'spam',
    label: "It's spam",
    descriptionPrompt: 'What Kind Of Spam?',
  },
  {
    key: 'nudity',
    label: 'Nudity Or Sexual Activity',
    descriptionPrompt: 'What Kind Of Nudity Or Sexual Activity?',
  },
  {
    key: 'hate_speech',
    label: 'Hate Speech Or Symbols',
    descriptionPrompt: 'What Kind Of Hate Speech Or Symbols?',
  },
  {
    key: 'violence',
    label: 'Violence Or Dangerous Organizations',
    descriptionPrompt: 'What Kind Of Violence Or Dangerous Organizations?',
  },
  {
    key: 'bullying',
    label: 'Bullying Or Harassment',
    descriptionPrompt: 'What Kind Of Bullying Or Harassment?',
  },
  {
    key: 'scam',
    label: 'Scam Or Fraud',
    descriptionPrompt: 'What Kind Of Scam Or Fraud?',
  },
];
const REEL_REPORT_THANK_YOU = {
  title: 'Thank you for letting us know',
  message: 'We use your feedback to help us learn and keep the community safe. We will review this post.',
};

module.exports = {
  BUSINESS_TYPE_TARGETS,
  CAMPAIGN_STATUSES,
  CREATIVE_TYPES,
  VISIBILITY_SCOPES,
  DEFAULT_DAILY_BUDGET,
  DEFAULT_DURATION_DAYS,
  DESCRIPTION_MAX_LENGTH,
  DURATION_PRESETS,
  GST_RATE,
  PAYMENT_STATUSES,
  PLATFORM_FEE,
  REEL_REPORT_DESCRIPTION_MAX_LENGTH,
  REEL_REPORT_REASONS,
  REEL_REPORT_THANK_YOU,
  VIDEO_MAX_DURATION_SECONDS,
};
