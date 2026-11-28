const mongoose = require('mongoose');

const additionalServiceConfigSchema = new mongoose.Schema({
  serviceKey: {
    type: String,
    required: true,
    unique: true
  },
  title: { 
    type: String, 
    required: true 
  },
  description: { 
    type: String, 
    default: '' 
  },
  price: { 
    type: Number, 
    required: true, 
    default: 50 
  },
  isEnabled: { 
    type: Boolean, 
    default: true 
  },
  configuredBy: { 
    type: String, 
    default: 'Super Admin' 
  }
}, { timestamps: true });

module.exports = mongoose.model('AdditionalServiceConfig', additionalServiceConfigSchema);
