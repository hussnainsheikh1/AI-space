const mongoose = require('mongoose');

const medicalAssessmentSchema = new mongoose.Schema({
  // Patient Information
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assessmentType: {
    type: String,
    enum: ['pre_flight', 'post_flight', 'routine', 'emergency', 'fitness_check'],
    required: true
  },
  
  // Assessment Details
  assessmentDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  conductedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Vital Signs
  vitalSigns: {
    height: {
      value: Number, // in cm
      unit: {
        type: String,
        default: 'cm'
      }
    },
    weight: {
      value: Number, // in kg
      unit: {
        type: String,
        default: 'kg'
      }
    },
    bloodPressure: {
      systolic: Number,
      diastolic: Number,
      unit: {
        type: String,
        default: 'mmHg'
      }
    },
    heartRate: {
      value: Number, // bpm
      unit: {
        type: String,
        default: 'bpm'
      }
    },
    temperature: {
      value: Number, // in Celsius
      unit: {
        type: String,
        default: 'C'
      }
    },
    oxygenSaturation: {
      value: Number, // percentage
      unit: {
        type: String,
        default: '%'
      }
    }
  },
  
  // Physical Examination
  physicalExam: {
    cardiovascular: {
      status: {
        type: String,
        enum: ['normal', 'abnormal', 'requires_attention']
      },
      notes: String
    },
    respiratory: {
      status: {
        type: String,
        enum: ['normal', 'abnormal', 'requires_attention']
      },
      notes: String
    },
    neurological: {
      status: {
        type: String,
        enum: ['normal', 'abnormal', 'requires_attention']
      },
      notes: String
    },
    musculoskeletal: {
      status: {
        type: String,
        enum: ['normal', 'abnormal', 'requires_attention']
      },
      notes: String
    },
    vision: {
      leftEye: String,
      rightEye: String,
      corrected: Boolean,
      notes: String
    },
    hearing: {
      status: {
        type: String,
        enum: ['normal', 'impaired', 'requires_aid']
      },
      notes: String
    }
  },
  
  // Laboratory Tests
  labTests: [{
    testName: String,
    result: String,
    normalRange: String,
    status: {
      type: String,
      enum: ['normal', 'abnormal', 'borderline']
    },
    notes: String
  }],
  
  // Medical History
  medicalHistory: {
    currentMedications: [String],
    allergies: [String],
    chronicConditions: [String],
    surgicalHistory: [String],
    familyHistory: [String]
  },
  
  // Space-Specific Assessments
  spaceReadiness: {
    motionSickness: {
      susceptibility: {
        type: String,
        enum: ['low', 'medium', 'high']
      },
      previousExperience: String
    },
    gForceAdaptation: {
      tolerance: {
        type: String,
        enum: ['excellent', 'good', 'fair', 'poor']
      },
      testResults: String
    },
    claustrophobia: {
      level: {
        type: String,
        enum: ['none', 'mild', 'moderate', 'severe']
      },
      notes: String
    },
    pressureAdaptation: {
      tolerance: {
        type: String,
        enum: ['excellent', 'good', 'fair', 'poor']
      },
      notes: String
    }
  },
  
  // Psychological Assessment
  psychologicalEval: {
    stressHandling: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    },
    teamwork: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    },
    communication: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    },
    decisionMaking: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    },
    notes: String
  },
  
  // Risk Factors
  riskFactors: [{
    factor: String,
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    },
    mitigation: String
  }],
  
  // Recommendations
  recommendations: [String],
  restrictions: [String],
  
  // Clearance Status
  clearanceStatus: {
    type: String,
    enum: ['cleared', 'cleared_with_conditions', 'not_cleared', 'requires_follow_up'],
    required: true
  },
  clearanceValidUntil: Date,
  
  // Follow-up
  followUpRequired: {
    type: Boolean,
    default: false
  },
  followUpDate: Date,
  followUpReason: String,
  
  // Documents and Images
  attachments: [{
    filename: String,
    originalName: String,
    path: String,
    mimeType: String,
    size: Number,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Assessment Summary
  overallAssessment: {
    type: String,
    required: true
  },
  
  // Digital Signature
  digitalSignature: {
    signed: {
      type: Boolean,
      default: false
    },
    signedAt: Date,
    signedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for BMI calculation
medicalAssessmentSchema.virtual('bmi').get(function() {
  if (this.vitalSigns.height && this.vitalSigns.weight) {
    const heightInMeters = this.vitalSigns.height.value / 100;
    return (this.vitalSigns.weight.value / (heightInMeters * heightInMeters)).toFixed(1);
  }
  return null;
});

// Virtual for clearance expiry status
medicalAssessmentSchema.virtual('isExpired').get(function() {
  if (this.clearanceValidUntil) {
    return new Date() > this.clearanceValidUntil;
  }
  return false;
});

// Index for performance
medicalAssessmentSchema.index({ patient: 1, assessmentDate: -1 });
medicalAssessmentSchema.index({ clearanceStatus: 1 });
medicalAssessmentSchema.index({ assessmentType: 1 });

// Static method to find valid clearances
medicalAssessmentSchema.statics.findValidClearances = function() {
  return this.find({
    clearanceStatus: { $in: ['cleared', 'cleared_with_conditions'] },
    clearanceValidUntil: { $gt: new Date() }
  });
};

// Static method to find expiring clearances
medicalAssessmentSchema.statics.findExpiringClearances = function(days = 30) {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + days);
  
  return this.find({
    clearanceStatus: { $in: ['cleared', 'cleared_with_conditions'] },
    clearanceValidUntil: { $lte: expiryDate, $gt: new Date() }
  });
};

module.exports = mongoose.model('MedicalAssessment', medicalAssessmentSchema);
