const express = require('express');
const { body, validationResult } = require('express-validator');
const RiskAnalysis = require('../models/RiskAnalysis');
const Mission = require('../models/Mission');
const { requireRole } = require('../middleware/auth');
const riskAnalysisService = require('../services/riskAnalysisService');

const router = express.Router();

// GET /risk-analysis - List all risk analyses
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const missionId = req.query.mission;
    const riskLevel = req.query.riskLevel;
    const analysisType = req.query.analysisType;
    
    // Build query
    const query = {};
    if (missionId) query.mission = missionId;
    if (riskLevel) query.riskLevel = riskLevel;
    if (analysisType) query.analysisType = analysisType;
    
    const analyses = await RiskAnalysis.find(query)
      .populate('mission', 'missionCode name plannedLaunchDate')
      .populate('conductedBy', 'firstName lastName')
      .sort({ analysisDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await RiskAnalysis.countDocuments(query);
    
    // Get risk statistics
    const riskStats = {
      critical: await RiskAnalysis.countDocuments({ riskLevel: 'critical' }),
      high: await RiskAnalysis.countDocuments({ riskLevel: 'high' }),
      medium: await RiskAnalysis.countDocuments({ riskLevel: 'medium' }),
      low: await RiskAnalysis.countDocuments({ riskLevel: 'low' })
    };
    
    // Get active alerts (mock data for now - replace with real alert system)
    const activeAlerts = [
      // This would come from a real alerting system
    ];
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: {
          analyses,
          riskStats,
          activeAlerts,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });
    }
    
    // Get missions for filter dropdown
    const missions = await Mission.find({ status: { $ne: 'cancelled' } })
      .select('missionCode name')
      .sort({ plannedLaunchDate: -1 });
    
    res.render('risk-analysis/index', {
      title: 'Risk Analysis - Space Mission Control',
      pageClass: 'risk-analysis-page',
      riskAnalyses: analyses, // Template expects riskAnalyses, not analyses
      missions,
      riskStats,
      activeAlerts,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      },
      filters: { missionId, riskLevel, analysisType },
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching risk analyses:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching risk analyses'
      });
    }
    req.flash('error', 'Error loading risk analyses');
    res.redirect('/dashboard');
  }
});

// GET /risk-analysis/new - Create risk analysis form
router.get('/new', requireRole(['admin', 'mission_controller']), async (req, res) => {
  try {
    const missions = await Mission.find({ 
      status: { $in: ['planning', 'scheduled', 'active'] }
    }).select('missionCode name plannedLaunchDate').sort({ plannedLaunchDate: 1 });
    
    res.render('risk-analysis/new', {
      title: 'New Risk Analysis - Space Mission Control',
      pageClass: 'risk-analysis-form-page',
      missions,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error loading risk analysis form:', error);
    req.flash('error', 'Error loading form');
    res.redirect('/risk-analysis');
  }
});

// POST /risk-analysis - Create new risk analysis
router.post('/', requireRole(['admin', 'mission_controller']), [
  body('mission').isMongoId().withMessage('Invalid mission ID'),
  body('analysisType').isIn(['pre_mission', 'real_time', 'post_mission', 'emergency']).withMessage('Invalid analysis type')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: errors.array()
        });
      }
      
      req.flash('error', errors.array()[0].msg);
      return res.redirect('/risk-analysis/new');
    }
    
    const mission = await Mission.findById(req.body.mission);
    if (!mission) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Mission not found'
        });
      }
      req.flash('error', 'Mission not found');
      return res.redirect('/risk-analysis/new');
    }
    
    // Generate AI-powered risk analysis
    const analysisData = await riskAnalysisService.generateRiskAnalysis(mission, req.body.analysisType);
    
    const riskAnalysis = new RiskAnalysis({
      mission: mission._id,
      analysisType: req.body.analysisType,
      conductedBy: req.user._id,
      ...analysisData
    });
    
    await riskAnalysis.save();
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(201).json({
        success: true,
        message: 'Risk analysis created successfully',
        data: riskAnalysis
      });
    }
    
    req.flash('success', `Risk analysis ${riskAnalysis.analysisId} created successfully`);
    res.redirect(`/risk-analysis/${riskAnalysis._id}`);
  } catch (error) {
    console.error('Error creating risk analysis:', error);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error creating risk analysis'
      });
    }
    
    req.flash('error', 'Error creating risk analysis');
    res.redirect('/risk-analysis/new');
  }
});

// GET /risk-analysis/:id - View risk analysis details
router.get('/:id', async (req, res) => {
  try {
    const analysis = await RiskAnalysis.findById(req.params.id)
      .populate('mission', 'missionCode name plannedLaunchDate type status')
      .populate('conductedBy', 'firstName lastName')
      .populate('validation.validatedBy', 'firstName lastName')
      .populate('approval.approvedBy', 'firstName lastName');
    
    if (!analysis) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Risk analysis not found'
        });
      }
      req.flash('error', 'Risk analysis not found');
      return res.redirect('/risk-analysis');
    }
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: analysis
      });
    }
    
    res.render('risk-analysis/detail', {
      title: `Risk Analysis ${analysis.analysisId} - Space Mission Control`,
      pageClass: 'risk-analysis-detail-page',
      analysis,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching risk analysis:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching risk analysis'
      });
    }
    req.flash('error', 'Error loading risk analysis');
    res.redirect('/risk-analysis');
  }
});

// POST /risk-analysis/:id/validate - Validate risk analysis
router.post('/:id/validate', requireRole(['admin', 'mission_controller']), [
  body('comments').optional().trim().isLength({ max: 500 }).withMessage('Comments too long')
], async (req, res) => {
  try {
    const analysis = await RiskAnalysis.findById(req.params.id);
    
    if (!analysis) {
      return res.status(404).json({
        success: false,
        message: 'Risk analysis not found'
      });
    }
    
    analysis.validation = {
      validated: true,
      validatedBy: req.user._id,
      validatedAt: new Date(),
      comments: req.body.comments
    };
    
    await analysis.save();
    
    res.json({
      success: true,
      message: 'Risk analysis validated successfully'
    });
  } catch (error) {
    console.error('Error validating risk analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Error validating risk analysis'
    });
  }
});

// POST /risk-analysis/:id/approve - Approve risk analysis
router.post('/:id/approve', requireRole(['admin']), [
  body('conditions').optional().isArray().withMessage('Conditions must be an array')
], async (req, res) => {
  try {
    const analysis = await RiskAnalysis.findById(req.params.id);
    
    if (!analysis) {
      return res.status(404).json({
        success: false,
        message: 'Risk analysis not found'
      });
    }
    
    if (!analysis.validation.validated) {
      return res.status(400).json({
        success: false,
        message: 'Risk analysis must be validated before approval'
      });
    }
    
    analysis.approval = {
      approved: true,
      approvedBy: req.user._id,
      approvedAt: new Date(),
      conditions: req.body.conditions || []
    };
    
    await analysis.save();
    
    res.json({
      success: true,
      message: 'Risk analysis approved successfully'
    });
  } catch (error) {
    console.error('Error approving risk analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving risk analysis'
    });
  }
});

// GET /risk-analysis/mission/:missionId - Get risk analyses for a specific mission
router.get('/mission/:missionId', async (req, res) => {
  try {
    const analyses = await RiskAnalysis.find({ mission: req.params.missionId })
      .populate('conductedBy', 'firstName lastName')
      .sort({ analysisDate: -1 });
    
    res.json({
      success: true,
      data: analyses
    });
  } catch (error) {
    console.error('Error fetching mission risk analyses:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching risk analyses'
    });
  }
});

// POST /risk-analysis/:id/update-real-time - Update real-time data
router.post('/:id/update-real-time', requireRole(['admin', 'mission_controller']), async (req, res) => {
  try {
    const analysis = await RiskAnalysis.findById(req.params.id);
    
    if (!analysis) {
      return res.status(404).json({
        success: false,
        message: 'Risk analysis not found'
      });
    }
    
    if (analysis.analysisType !== 'real_time') {
      return res.status(400).json({
        success: false,
        message: 'Only real-time analyses can be updated'
      });
    }
    
    // Update real-time data using the service
    const updatedData = await riskAnalysisService.updateRealTimeData(analysis);
    
    Object.assign(analysis, updatedData);
    analysis.realTimeData.lastUpdate = new Date();
    
    await analysis.save();
    
    res.json({
      success: true,
      message: 'Real-time data updated successfully',
      data: analysis
    });
  } catch (error) {
    console.error('Error updating real-time data:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating real-time data'
    });
  }
});

module.exports = router;
