const express = require('express');
const { body, validationResult } = require('express-validator');
const Mission = require('../models/Mission');
const User = require('../models/User');
const RiskAnalysis = require('../models/RiskAnalysis');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /missions - List all missions
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status;
    const type = req.query.type;
    const search = req.query.search;
    
    // Build query
    const query = {};
    if (status) query.status = status;
    if (type) query.type = type;
    if (search) {
      query.$or = [
        { missionCode: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } }
      ];
    }
    
    const missions = await Mission.find(query)
      .populate('missionCommander', 'firstName lastName')
      .populate('crew.user', 'firstName lastName')
      .sort({ plannedLaunchDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Mission.countDocuments(query);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: {
          missions,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });
    }
    
    res.render('missions/index', {
      title: 'Missions - Space Mission Control',
      pageClass: 'missions-page',
      missions,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      },
      filters: { status, type, search },
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching missions:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching missions'
      });
    }
    req.flash('error', 'Error loading missions');
    res.redirect('/dashboard');
  }
});

// GET /missions/new - Create mission form
router.get('/new', requireRole(['admin', 'mission_controller']), async (req, res) => {
  try {
    const commanders = await User.find({ 
      role: { $in: ['mission_controller', 'admin'] },
      isActive: true 
    }).select('firstName lastName');
    
    res.render('missions/new', {
      title: 'Create Mission - Space Mission Control',
      pageClass: 'mission-form-page',
      commanders,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error loading mission form:', error);
    req.flash('error', 'Error loading mission form');
    res.redirect('/missions');
  }
});

// POST /missions - Create new mission
router.post('/', requireRole(['admin', 'mission_controller']), [
  body('name').trim().isLength({ min: 3, max: 100 }).withMessage('Mission name must be between 3 and 100 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('type').isIn(['orbital', 'suborbital', 'lunar', 'mars', 'space_station', 'research']).withMessage('Invalid mission type'),
  body('plannedLaunchDate').isISO8601().withMessage('Invalid launch date'),
  body('estimatedDuration').isNumeric().withMessage('Duration must be a number'),
  body('missionCommander').isMongoId().withMessage('Invalid mission commander'),
  body('maxPassengers').isInt({ min: 1, max: 20 }).withMessage('Max passengers must be between 1 and 20')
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
      
      const commanders = await User.find({ 
        role: { $in: ['mission_controller', 'admin'] },
        isActive: true 
      }).select('firstName lastName');
      
      req.flash('error', errors.array()[0].msg);
      return res.render('missions/new', {
        title: 'Create Mission - Space Mission Control',
        pageClass: 'mission-form-page',
        commanders,
        formData: req.body,
        messages: req.flash()
      });
    }
    
    const missionData = {
      ...req.body,
      plannedLaunchDate: new Date(req.body.plannedLaunchDate),
      estimatedDuration: parseFloat(req.body.estimatedDuration),
      maxPassengers: parseInt(req.body.maxPassengers)
    };
    
    // Add launch site if provided
    if (req.body.launchSiteName) {
      missionData.launchSite = {
        name: req.body.launchSiteName,
        latitude: req.body.launchSiteLatitude ? parseFloat(req.body.launchSiteLatitude) : undefined,
        longitude: req.body.launchSiteLongitude ? parseFloat(req.body.launchSiteLongitude) : undefined,
        country: req.body.launchSiteCountry
      };
    }
    
    // Add vehicle info if provided
    if (req.body.vehicleName) {
      missionData.vehicle = {
        name: req.body.vehicleName,
        model: req.body.vehicleModel,
        serialNumber: req.body.vehicleSerial
      };
    }
    
    const mission = new Mission(missionData);
    await mission.save();
    
    // Log mission creation
    mission.logs.push({
      type: 'info',
      message: `Mission created by ${req.user.fullName}`,
      loggedBy: req.user._id
    });
    await mission.save();
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(201).json({
        success: true,
        message: 'Mission created successfully',
        data: mission
      });
    }
    
    req.flash('success', `Mission ${mission.missionCode} created successfully`);
    res.redirect(`/missions/${mission._id}`);
  } catch (error) {
    console.error('Error creating mission:', error);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error creating mission'
      });
    }
    
    req.flash('error', 'Error creating mission');
    res.redirect('/missions/new');
  }
});

// GET /missions/:id - View mission details
router.get('/:id', async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id)
      .populate('missionCommander', 'firstName lastName email')
      .populate('crew.user', 'firstName lastName email role')
      .populate('logs.loggedBy', 'firstName lastName');
    
    if (!mission) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Mission not found'
        });
      }
      req.flash('error', 'Mission not found');
      return res.redirect('/missions');
    }
    
    // Get risk analyses for this mission
    const riskAnalyses = await RiskAnalysis.find({ mission: mission._id })
      .populate('conductedBy', 'firstName lastName')
      .sort({ analysisDate: -1 })
      .limit(5);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: { mission, riskAnalyses }
      });
    }
    
    res.render('missions/detail', {
      title: `${mission.missionCode} - Space Mission Control`,
      pageClass: 'mission-detail-page',
      mission,
      riskAnalyses,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching mission:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching mission'
      });
    }
    req.flash('error', 'Error loading mission');
    res.redirect('/missions');
  }
});

// POST /missions/:id/crew - Add crew member
router.post('/:id/crew', requireRole(['admin', 'mission_controller']), [
  body('userId').isMongoId().withMessage('Invalid user ID'),
  body('role').isIn(['pilot', 'engineer', 'scientist', 'medical_officer', 'passenger']).withMessage('Invalid crew role'),
  body('seatNumber').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }
    
    const mission = await Mission.findById(req.params.id);
    if (!mission) {
      return res.status(404).json({
        success: false,
        message: 'Mission not found'
      });
    }
    
    // Check if user is already on crew
    const existingMember = mission.crew.find(member => 
      member.user.toString() === req.body.userId
    );
    
    if (existingMember) {
      return res.status(400).json({
        success: false,
        message: 'User is already a crew member'
      });
    }
    
    // Check capacity
    if (req.body.role === 'passenger' && mission.currentPassengerCount >= mission.maxPassengers) {
      return res.status(400).json({
        success: false,
        message: 'Mission is at maximum passenger capacity'
      });
    }
    
    // Add crew member
    mission.crew.push({
      user: req.body.userId,
      role: req.body.role,
      seatNumber: req.body.seatNumber
    });
    
    // Log the addition
    const user = await User.findById(req.body.userId);
    mission.logs.push({
      type: 'info',
      message: `${user.fullName} added as ${req.body.role}`,
      loggedBy: req.user._id
    });
    
    await mission.save();
    
    res.json({
      success: true,
      message: 'Crew member added successfully'
    });
  } catch (error) {
    console.error('Error adding crew member:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding crew member'
    });
  }
});

// DELETE /missions/:id/crew/:crewId - Remove crew member
router.delete('/:id/crew/:crewId', requireRole(['admin', 'mission_controller']), async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) {
      return res.status(404).json({
        success: false,
        message: 'Mission not found'
      });
    }
    
    const crewMember = mission.crew.id(req.params.crewId);
    if (!crewMember) {
      return res.status(404).json({
        success: false,
        message: 'Crew member not found'
      });
    }
    
    const user = await User.findById(crewMember.user);
    mission.crew.pull(req.params.crewId);
    
    // Log the removal
    mission.logs.push({
      type: 'info',
      message: `${user.fullName} removed from crew`,
      loggedBy: req.user._id
    });
    
    await mission.save();
    
    res.json({
      success: true,
      message: 'Crew member removed successfully'
    });
  } catch (error) {
    console.error('Error removing crew member:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing crew member'
    });
  }
});

module.exports = router;
