const mongoose = require('mongoose');

const missionSchema = new mongoose.Schema({
  // Basic Information
  missionCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  
  // Mission Details
  type: {
    type: String,
    enum: ['orbital', 'suborbital', 'lunar', 'mars', 'space_station', 'research'],
    required: true
  },
  status: {
    type: String,
    enum: ['planning', 'scheduled', 'active', 'completed', 'cancelled', 'delayed'],
    default: 'planning'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  
  // Timeline
  plannedLaunchDate: {
    type: Date,
    required: true
  },
  actualLaunchDate: Date,
  estimatedDuration: {
    type: Number, // in hours
    required: true
  },
  actualDuration: Number,
  
  // Location and Destination
  launchSite: {
    name: String,
    latitude: Number,
    longitude: Number,
    country: String
  },
  destination: {
    name: String,
    coordinates: {
      latitude: Number,
      longitude: Number,
      altitude: Number // in km
    }
  },
  
  // Personnel
  missionCommander: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  crew: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['pilot', 'engineer', 'scientist', 'medical_officer', 'passenger']
    },
    seatNumber: String
  }],
  maxPassengers: {
    type: Number,
    default: 6
  },
  
  // Vehicle Information
  vehicle: {
    name: String,
    model: String,
    serialNumber: String,
    lastMaintenance: Date,
    flightHours: Number
  },
  
  // Risk Assessment
  riskLevel: {
    overall: {
      type: String,
      enum: ['very_low', 'low', 'medium', 'high', 'very_high'],
      default: 'medium'
    },
    technical: Number, // 0-100
    weather: Number,   // 0-100
    medical: Number,   // 0-100
    operational: Number // 0-100
  },
  
  // Weather Conditions
  weatherData: {
    temperature: Number,
    humidity: Number,
    windSpeed: Number,
    windDirection: Number,
    pressure: Number,
    visibility: Number,
    conditions: String,
    lastUpdated: Date
  },
  
  // Mission Parameters
  objectives: [String],
  successCriteria: [String],
  
  // Communication
  communicationWindows: [{
    start: Date,
    end: Date,
    type: String // 'voice', 'data', 'emergency'
  }],
  
  // Emergency Procedures
  emergencyProcedures: [{
    scenario: String,
    procedure: String,
    contactInfo: String
  }],
  
  // Documentation
  documents: [{
    name: String,
    type: String,
    url: String,
    uploadedAt: Date,
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  
  // Mission Log
  logs: [{
    timestamp: {
      type: Date,
      default: Date.now
    },
    type: {
      type: String,
      enum: ['info', 'warning', 'error', 'critical']
    },
    message: String,
    loggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  
  // Financial
  estimatedCost: Number,
  actualCost: Number,
  currency: {
    type: String,
    default: 'USD'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for current passenger count
missionSchema.virtual('currentPassengerCount').get(function() {
  return this.crew ? this.crew.filter(member => member.role === 'passenger').length : 0;
});

// Virtual for available seats
missionSchema.virtual('availableSeats').get(function() {
  return this.maxPassengers - this.currentPassengerCount;
});

// Virtual for mission duration in days
missionSchema.virtual('durationDays').get(function() {
  return Math.ceil(this.estimatedDuration / 24);
});

// Index for performance
missionSchema.index({ missionCode: 1 });
missionSchema.index({ status: 1 });
missionSchema.index({ plannedLaunchDate: 1 });
missionSchema.index({ type: 1 });

// Pre-save middleware to generate mission code if not provided
missionSchema.pre('save', function(next) {
  if (!this.missionCode) {
    const year = new Date().getFullYear();
    const randomCode = Math.random().toString(36).substr(2, 4).toUpperCase();
    this.missionCode = `SM${year}${randomCode}`;
  }
  next();
});

// Static method to find active missions
missionSchema.statics.findActive = function() {
  return this.find({ status: { $in: ['scheduled', 'active'] } });
};

// Static method to find missions by date range
missionSchema.statics.findByDateRange = function(startDate, endDate) {
  return this.find({
    plannedLaunchDate: {
      $gte: startDate,
      $lte: endDate
    }
  });
};

module.exports = mongoose.model('Mission', missionSchema);
