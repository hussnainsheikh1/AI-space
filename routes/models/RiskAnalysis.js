const mongoose = require('mongoose');

const riskAnalysisSchema = new mongoose.Schema({
  // Basic Information
  analysisId: {
    type: String,
    required: true,
    unique: true
  },
  mission: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mission',
    required: true
  },
  analysisDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  conductedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Analysis Type
  analysisType: {
    type: String,
    enum: ['pre_mission', 'real_time', 'post_mission', 'emergency'],
    required: true
  },
  
  // Overall Risk Assessment
  overallRiskScore: {
    type: Number,
    min: 0,
    max: 100,
    required: true
  },
  riskLevel: {
    type: String,
    enum: ['very_low', 'low', 'medium', 'high', 'very_high', 'critical'],
    required: true
  },
  
  // Risk Categories
  riskCategories: {
    technical: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      factors: [{
        name: String,
        description: String,
        probability: {
          type: Number,
          min: 0,
          max: 100
        },
        impact: {
          type: Number,
          min: 0,
          max: 100
        },
        riskScore: {
          type: Number,
          min: 0,
          max: 100
        },
        mitigation: String,
        status: {
          type: String,
          enum: ['identified', 'assessed', 'mitigated', 'monitored', 'closed']
        }
      }]
    },
    
    environmental: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      factors: [{
        name: String,
        description: String,
        probability: Number,
        impact: Number,
        riskScore: Number,
        mitigation: String,
        status: String
      }]
    },
    
    human: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      factors: [{
        name: String,
        description: String,
        probability: Number,
        impact: Number,
        riskScore: Number,
        mitigation: String,
        status: String
      }]
    },
    
    operational: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      factors: [{
        name: String,
        description: String,
        probability: Number,
        impact: Number,
        riskScore: Number,
        mitigation: String,
        status: String
      }]
    }
  },
  
  // Weather Analysis
  weatherRisk: {
    currentConditions: {
      temperature: Number,
      humidity: Number,
      windSpeed: Number,
      windDirection: Number,
      pressure: Number,
      visibility: Number,
      precipitation: Number,
      cloudCover: Number
    },
    forecast: [{
      datetime: Date,
      temperature: Number,
      windSpeed: Number,
      precipitation: Number,
      conditions: String,
      riskLevel: String
    }],
    weatherScore: {
      type: Number,
      min: 0,
      max: 100
    },
    recommendedAction: String
  },
  
  // AI Analysis Results
  aiAnalysis: {
    algorithmVersion: String,
    confidence: {
      type: Number,
      min: 0,
      max: 100
    },
    recommendations: [String],
    predictedOutcome: {
      successProbability: {
        type: Number,
        min: 0,
        max: 100
      },
      riskFactors: [String],
      mitigationSuggestions: [String]
    },
    anomaliesDetected: [{
      type: String,
      severity: String,
      description: String,
      recommendation: String
    }]
  },
  
  // Historical Data Comparison
  historicalComparison: {
    similarMissions: [{
      missionId: String,
      similarity: Number,
      outcome: String,
      lessonsLearned: String
    }],
    trendAnalysis: {
      riskTrend: String, // 'increasing', 'decreasing', 'stable'
      comparisonPeriod: String,
      notes: String
    }
  },
  
  // Risk Matrix
  riskMatrix: [{
    riskId: String,
    category: String,
    description: String,
    probability: {
      type: String,
      enum: ['very_low', 'low', 'medium', 'high', 'very_high']
    },
    impact: {
      type: String,
      enum: ['negligible', 'minor', 'moderate', 'major', 'catastrophic']
    },
    riskRating: {
      type: String,
      enum: ['very_low', 'low', 'medium', 'high', 'very_high', 'critical']
    },
    owner: String,
    mitigation: String,
    status: String,
    dueDate: Date
  }],
  
  // Recommendations
  recommendations: [{
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    },
    category: String,
    description: String,
    implementation: String,
    timeline: String,
    responsible: String,
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending'
    }
  }],
  
  // Decision Support
  goNoGoRecommendation: {
    decision: {
      type: String,
      enum: ['go', 'no_go', 'conditional_go', 'delay'],
      required: true
    },
    rationale: String,
    conditions: [String],
    reviewDate: Date
  },
  
  // Monitoring Parameters
  monitoringPoints: [{
    parameter: String,
    currentValue: Number,
    threshold: Number,
    alertLevel: String,
    action: String
  }],
  
  // Real-time Updates
  realTimeData: {
    lastUpdate: Date,
    autoUpdate: {
      type: Boolean,
      default: true
    },
    dataSource: String,
    status: {
      type: String,
      enum: ['active', 'inactive', 'error']
    }
  },
  
  // Validation and Approval
  validation: {
    validated: {
      type: Boolean,
      default: false
    },
    validatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    validatedAt: Date,
    comments: String
  },
  
  approval: {
    approved: {
      type: Boolean,
      default: false
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvedAt: Date,
    conditions: [String]
  },
  
  // Analysis Metadata
  metadata: {
    version: {
      type: Number,
      default: 1
    },
    previousVersion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RiskAnalysis'
    },
    analysisTime: Number, // Time taken for analysis in seconds
    dataQuality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for overall risk color coding
riskAnalysisSchema.virtual('riskColor').get(function() {
  const colors = {
    'very_low': '#28a745',
    'low': '#6f42c1',
    'medium': '#ffc107',
    'high': '#fd7e14',
    'very_high': '#dc3545',
    'critical': '#721c24'
  };
  return colors[this.riskLevel] || '#6c757d';
});

// Index for performance
riskAnalysisSchema.index({ mission: 1, analysisDate: -1 });
riskAnalysisSchema.index({ analysisType: 1 });
riskAnalysisSchema.index({ overallRiskScore: 1 });
riskAnalysisSchema.index({ riskLevel: 1 });

// Pre-save middleware to generate analysis ID
riskAnalysisSchema.pre('save', function(next) {
  if (!this.analysisId) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    this.analysisId = `RA${timestamp}${random}`.toUpperCase();
  }
  next();
});

// Static method to find high-risk analyses
riskAnalysisSchema.statics.findHighRisk = function() {
  return this.find({
    riskLevel: { $in: ['high', 'very_high', 'critical'] }
  });
};

// Static method to find recent analyses
riskAnalysisSchema.statics.findRecent = function(days = 7) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  
  return this.find({
    analysisDate: { $gte: date }
  }).sort({ analysisDate: -1 });
};

// Instance method to calculate category average
riskAnalysisSchema.methods.getCategoryAverage = function() {
  const categories = this.riskCategories;
  const scores = [
    categories.technical?.score || 0,
    categories.environmental?.score || 0,
    categories.human?.score || 0,
    categories.operational?.score || 0
  ].filter(score => score > 0);
  
  return scores.length > 0 ? scores.reduce((a, b) => a + b) / scores.length : 0;
};

module.exports = mongoose.model('RiskAnalysis', riskAnalysisSchema);
