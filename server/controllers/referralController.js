const User = require('../models/User');
const { ensureReferralConfig } = require('../models/ReferralConfig');

function generateUniqueCode(name = 'ZYP') {
  const prefix = String(name || 'ZYP').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3).padEnd(3, 'Z');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${rand}`;
}

async function ensureUserReferralCode(user) {
  if (!user) return null;
  if (user.referralCode) return user.referralCode;
  for (let i = 0; i < 5; i++) {
    const code = generateUniqueCode(user.name);
    const exists = await User.findOne({ referralCode: code }).select('_id');
    if (!exists) {
      user.referralCode = code;
      await user.save();
      return code;
    }
  }
  user.referralCode = `ZYP${Date.now().toString().slice(-5)}`;
  await user.save();
  return user.referralCode;
}

exports.getMyReferralData = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.query.userId;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const code = await ensureUserReferralCode(user);
    const config = await ensureReferralConfig();

    const referredUsers = await User.find({ referredBy: user._id })
      .select('name createdAt referralRewardClaimed')
      .sort({ createdAt: -1 })
      .lean();

    const history = referredUsers.map((u) => ({
      id: u._id,
      name: u.name || 'Friend',
      initial: (u.name || 'FR').slice(0, 2).toUpperCase(),
      date: new Date(u.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: u.referralRewardClaimed ? 'Successful' : 'Pending',
      reward: u.referralRewardClaimed ? config.referrerReward : 0,
      subtitle: u.referralRewardClaimed ? 'First delivery completed' : 'Waiting for first parcel delivery'
    }));

    const successfulCount = referredUsers.filter((u) => u.referralRewardClaimed).length;
    const pendingCount = referredUsers.length - successfulCount;
    const totalEarned = (user.customerWallet?.transactions || [])
      .filter((t) => t.type === 'credit')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        referralCode: code,
        walletBalance: Number(user.customerWallet?.balance) || 0,
        transactions: (user.customerWallet?.transactions || []).slice().reverse(),
        stats: {
          totalInvites: referredUsers.length,
          successful: successfulCount,
          pending: pendingCount,
          rewardsEarned: totalEarned
        },
        history,
        config: {
          referrerReward: config.referrerReward,
          refereeReward: config.refereeReward,
          maxWalletUsagePerOrder: config.maxWalletUsagePerOrder
        }
      }
    });
  } catch (err) {
    console.error('Error fetching referral data:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch referral data' });
  }
};

exports.getReferralConfig = async (req, res) => {
  try {
    const cfg = await ensureReferralConfig();
    res.status(200).json({ success: true, data: cfg });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to load referral config' });
  }
};

exports.updateReferralConfig = async (req, res) => {
  try {
    const cfg = await ensureReferralConfig();
    const { referrerReward, refereeReward, maxWalletUsagePerOrder } = req.body;
    if (referrerReward !== undefined) cfg.referrerReward = Math.max(0, Number(referrerReward) || 0);
    if (refereeReward !== undefined) cfg.refereeReward = Math.max(0, Number(refereeReward) || 0);
    if (maxWalletUsagePerOrder !== undefined) cfg.maxWalletUsagePerOrder = Math.max(0, Number(maxWalletUsagePerOrder) || 0);
    await cfg.save();
    res.status(200).json({ success: true, data: cfg, message: 'Referral & Wallet settings updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update referral config' });
  }
};

exports.ensureUserReferralCode = ensureUserReferralCode;

exports.getCommissionConfig = async (req, res) => {
  try {
    const { ensureCommissionConfig } = require('../models/CommissionConfig');
    const cfg = await ensureCommissionConfig();
    res.status(200).json({ success: true, data: cfg });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to load commission config' });
  }
};

exports.updateCommissionConfig = async (req, res) => {
  try {
    const { ensureCommissionConfig } = require('../models/CommissionConfig');
    const cfg = await ensureCommissionConfig();
    const {
      riderCommissionPercent,
      hubCommissionPercent,
      originHubSharePercent,
      linehaulSharePercent,
      destHubSharePercent
    } = req.body;
    if (riderCommissionPercent !== undefined) cfg.riderCommissionPercent = Math.max(0, Math.min(80, Number(riderCommissionPercent) || 0));
    if (hubCommissionPercent !== undefined) cfg.hubCommissionPercent = Math.max(0, Math.min(80, Number(hubCommissionPercent) || 0));
    if (originHubSharePercent !== undefined) cfg.originHubSharePercent = Math.max(0, Math.min(100, Number(originHubSharePercent) || 0));
    if (linehaulSharePercent !== undefined) cfg.linehaulSharePercent = Math.max(0, Math.min(100, Number(linehaulSharePercent) || 0));
    if (destHubSharePercent !== undefined) cfg.destHubSharePercent = Math.max(0, Math.min(100, Number(destHubSharePercent) || 0));
    await cfg.save();
    res.status(200).json({ success: true, data: cfg, message: 'Commission & Hub split settings updated' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update commission config' });
  }
};
