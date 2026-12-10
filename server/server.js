const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or same-origin requests)
    if (!origin) return callback(null, true);
    // Allow all origins in production/dev for IP and domain access
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database Connection
mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
})
  .then(async () => {
    console.log('Connected to MongoDB');
    try {
      const User = require('./models/User');
      const indexes = await User.collection.indexes();
      for (const idx of indexes) {
        if (idx.name === 'phone_1' || idx.name === 'email_1') {
          await User.collection.dropIndex(idx.name).catch(() => {});
          console.log('[DB] Dropped legacy unique index:', idx.name);
        }
      }
      await User.syncIndexes();

      // Ensure authorized SuperAdmin account exists (8977761685 / zypergo2026@gmail.com)
      const adminPhone = '8977761685';
      const adminEmail = 'zypergo2026@gmail.com';
      const existingAdmin = await User.findOne({ role: 'SuperAdmin', phone: adminPhone });
      if (!existingAdmin) {
        await User.create({
          name: 'ZyperGo SuperAdmin',
          phone: adminPhone,
          email: adminEmail,
          role: 'SuperAdmin',
          password: process.env.ADMIN_DEFAULT_PASSWORD || 'ZyperGo@2026',
          isActive: true
        });
        console.log('[DB] Created authorized SuperAdmin account:', adminPhone, adminEmail);
      } else if (existingAdmin.email !== adminEmail) {
        existingAdmin.email = adminEmail;
        await existingAdmin.save();
      }
    } catch (migErr) {
      console.warn('[DB] Index/SuperAdmin sync warning:', migErr.message);
    }
  })
  .catch((error) => console.error('MongoDB connection error:', error));

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'ZYPERGO Backend is running' });
});


const bookingRoutes = require('./routes/bookingRoutes');
app.use('/api/bookings', bookingRoutes);

const supportRoutes = require('./routes/supportRoutes');
app.use('/api/support', supportRoutes);

const authRoutes = require('./routes/authRoutes');
app.use('/api/auth', authRoutes);

const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);

const riderRoutes = require('./routes/riderRoutes');
app.use('/api/rider', riderRoutes);

const adminRoutes = require('./routes/adminRoutes');
app.use('/api/admin', adminRoutes);

const partnerRoutes = require('./routes/partnerRoutes');
app.use('/api/partner', partnerRoutes);

const hubRoutes = require('./routes/hubRoutes');
app.use('/api/hub', hubRoutes);

const scanRoutes = require('./routes/scanRoutes');
app.use('/api/scan', scanRoutes);

const manifestRoutes = require('./routes/manifestRoutes');
app.use('/api/manifest', manifestRoutes);

const dispatchRoutes = require('./routes/dispatchRoutes');
app.use('/api/dispatch', dispatchRoutes);

const pricingRoutes = require('./routes/pricingRoutes');
app.use('/api/pricing', pricingRoutes);

const serviceabilityRoutes = require('./routes/serviceabilityRoutes');
app.use('/api/serviceability', serviceabilityRoutes);

const returnRoutes = require('./routes/returnRoutes');
app.use('/api/returns', returnRoutes);

const ndrRoutes = require('./routes/ndrRoutes');
app.use('/api/ndr', ndrRoutes);

const financeRoutes = require('./routes/financeRoutes');
app.use('/api/finance-settlements', financeRoutes);

const referralRoutes = require('./routes/referralRoutes');
app.use('/api/referrals', referralRoutes);

const analyticsRoutes = require('./routes/analyticsRoutes');
app.use('/api/analytics', analyticsRoutes);

const addressRoutes = require('./routes/addressRoutes');
app.use('/api/addresses', addressRoutes);

const enquiryRoutes = require('./routes/enquiryRoutes');
app.use('/api/enquiries', enquiryRoutes);

const blogRoutes = require('./routes/blogRoutes');
app.use('/api/blogs', blogRoutes);

const teamRoutes = require('./routes/teamRoutes');
app.use('/api/team', teamRoutes);

const uploadRoutes = require('./routes/uploadRoutes');
app.use('/api/upload', uploadRoutes);

const paymentRoutes = require('./routes/paymentRoutes');
app.use('/api/payments', paymentRoutes);

// Native Background GPS Location Endpoint (per-order live broadcast)
app.post('/api/orders/:id/location', async (req, res) => {
  try {
    const { id } = req.params;
    const { lat, lon, lng, heading, speed } = req.body || {};
    const numLat = Number(lat);
    const numLon = Number(lon ?? lng);
    if (!Number.isFinite(numLat) || !Number.isFinite(numLon)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lon are required' });
    }

    const numHeading = Number.isFinite(Number(heading)) ? Number(heading) : 0;
    const numSpeed = Number.isFinite(Number(speed)) ? Number(speed) : 0;
    const now = new Date();

    const Booking = require('./models/Booking');
    const User = require('./models/User');
    const mongoose = require('mongoose');

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { $or: [{ _id: id }, { trackingId: id }] }
      : { trackingId: id };

    const booking = await Booking.findOneAndUpdate(
      query,
      {
        $set: {
          captainLat: numLat,
          captainLon: numLon,
          captainHeading: numHeading,
          captainSpeed: numSpeed,
          lastLocationUpdate: now
        }
      },
      { new: true, strict: false }
    ).select('_id trackingId currentRider assignedRider');

    const riderId = booking?.currentRider || booking?.assignedRider;
    if (riderId) {
      await User.findByIdAndUpdate(riderId, {
        'riderDetails.currentLocation.lat': numLat,
        'riderDetails.currentLocation.lng': numLon,
        'riderDetails.currentLocation.heading': numHeading,
        'riderDetails.currentLocation.updatedAt': now,
        'riderDetails.lastLocationUpdate': now
      }).catch(() => {});
    }

    try {
      const io = socketService.getIO();
      const orderRoomPayload = {
        orderId: String(booking?._id || id),
        lat: numLat,
        lon: numLon,
        lng: numLon,
        heading: numHeading,
        speed: numSpeed,
        timestamp: now
      };
      io.to(`order_${id}`).emit('captain_location_changed', orderRoomPayload);
      if (booking?._id && String(booking._id) !== id) {
        io.to(`order_${booking._id}`).emit('captain_location_changed', orderRoomPayload);
      }
      if (booking?.trackingId) {
        io.to(`track_${booking.trackingId}`).emit('rider_location', {
          riderId: riderId ? String(riderId) : undefined,
          lat: numLat,
          lng: numLon,
          heading: numHeading,
          speed: numSpeed,
          timestamp: now
        });
      }
    } catch (sErr) {}

    return res.json({ success: true });
  } catch (err) {
    console.error('[Orders Location Error]:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to update order location' });
  }
});

// Serve static files in production if SERVE_STATIC is true or client dist exists
const fs = require('fs');

const clientDistPath = path.join(__dirname, '../client/dist');
if (process.env.SERVE_STATIC === 'true' || (process.env.NODE_ENV === 'production' && fs.existsSync(clientDistPath))) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Start server (runs in both production and development on EC2 / Node servers)
const PORT = process.env.PORT || 5000;
const http = require('http');
const server = http.createServer(app);

// Initialize Socket.io
const socketService = require('./socket');
socketService.init(server);

// Only listen if not running in Vercel serverless environment
if (!process.env.VERCEL) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ZYPERGO] Server is running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });

  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Please kill the process using this port or change PORT in .env`);
      process.exit(1);
    } else {
      console.error('Server error:', e);
    }
  });

  // Graceful shutdown handling for PM2 / EC2
  const handleShutdown = (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      console.log('HTTP server closed.');
      mongoose.connection.close(false, () => {
        console.log('MongoDB connection closed.');
        process.exit(0);
      });
    });
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

module.exports = app;

