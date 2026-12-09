const express = require('express');
const router = express.Router();
const TeamMember = require('../models/TeamMember');
const { protect, authorize } = require('../middleware/authMiddleware');

const DEFAULT_LEADERS = [
  { name: 'Sarah Jenkins', title: 'CHIEF EXECUTIVE OFFICER', photoUrl: '/images/team_portrait.png', order: 1 },
  { name: 'David Chen', title: 'CHIEF TECHNOLOGY OFFICER', photoUrl: '/images/team_portrait.png', order: 2 },
  { name: 'Elena Rodriguez', title: 'CHIEF OPERATIONS OFFICER', photoUrl: '/images/team_portrait.png', order: 3 },
  { name: 'Marcus Thorne', title: 'VP OF FLEET OPERATIONS', photoUrl: '/images/team_portrait.png', order: 4 }
];

async function ensureSeeded() {
  const count = await TeamMember.countDocuments();
  if (count === 0) {
    await TeamMember.insertMany(DEFAULT_LEADERS);
  }
}

// Public: Get active leadership team members
router.get('/', async (req, res) => {
  try {
    await ensureSeeded();
    const members = await TeamMember.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
    res.json({ success: true, data: members });
  } catch (err) {
    console.error('GET /api/team error:', err);
    res.status(500).json({ success: false, error: 'Failed to load team members' });
  }
});

// Admin: Get all team members
router.get('/admin', protect, authorize('SuperAdmin', 'OperationsAdmin'), async (req, res) => {
  try {
    await ensureSeeded();
    const members = await TeamMember.find().sort({ order: 1, createdAt: 1 });
    res.json({ success: true, data: members });
  } catch (err) {
    console.error('GET /api/team/admin error:', err);
    res.status(500).json({ success: false, error: 'Failed to load team members' });
  }
});

// Admin: Add new team member
router.post('/', protect, authorize('SuperAdmin', 'OperationsAdmin'), async (req, res) => {
  try {
    const { name, title, photoUrl, order, isActive } = req.body;
    if (!name?.trim() || !title?.trim()) {
      return res.status(400).json({ success: false, error: 'Name and title are required' });
    }
    const member = await TeamMember.create({
      name: name.trim(),
      title: title.trim(),
      photoUrl: photoUrl || '/images/team_portrait.png',
      order: Number(order) || 0,
      isActive: isActive !== false
    });
    res.status(201).json({ success: true, data: member });
  } catch (err) {
    console.error('POST /api/team error:', err);
    res.status(500).json({ success: false, error: 'Failed to create team member' });
  }
});

// Admin: Update team member
router.put('/:id', protect, authorize('SuperAdmin', 'OperationsAdmin'), async (req, res) => {
  try {
    const { name, title, photoUrl, order, isActive } = req.body;
    const member = await TeamMember.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name: name.trim() }),
        ...(title !== undefined && { title: title.trim() }),
        ...(photoUrl !== undefined && { photoUrl }),
        ...(order !== undefined && { order: Number(order) || 0 }),
        ...(isActive !== undefined && { isActive })
      },
      { new: true }
    );
    if (!member) return res.status(404).json({ success: false, error: 'Team member not found' });
    res.json({ success: true, data: member });
  } catch (err) {
    console.error('PUT /api/team/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to update team member' });
  }
});

// Admin: Delete team member
router.delete('/:id', protect, authorize('SuperAdmin', 'OperationsAdmin'), async (req, res) => {
  try {
    const deleted = await TeamMember.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, error: 'Team member not found' });
    res.json({ success: true, message: 'Team member deleted' });
  } catch (err) {
    console.error('DELETE /api/team/:id error:', err);
    res.status(500).json({ success: false, error: 'Failed to delete team member' });
  }
});

module.exports = router;
