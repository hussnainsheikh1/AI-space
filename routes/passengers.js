const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Mission = require('../models/Mission');
const MedicalAssessment = require('../models/MedicalAssessment');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /passengers - List all passengers
router.get('/', requireRole(['admin', 'mission_controller', 'medical_officer']), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search;
    const status = req.query.status;
    const clearanceStatus = req.query.clearanceStatus;
    
    // Build query
    const query = { role: 'passenger' };
    
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (status === 'active') {
      query.isActive = true;
    } else if (status === 'inactive') {
      query.isActive = false;
    }
    
    if (clearanceStatus) {
      query['medicalClearance.status'] = clearanceStatus;
    }
    
    const passengers = await User.find(query)
      .select('-password')
      .sort({ lastName: 1, firstName: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await User.countDocuments(query);
    
    // Get mission counts for each passenger
    for (let passenger of passengers) {
      passenger.missionCount = await Mission.countDocuments({
        'crew.user': passenger._id
      });
    }
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: {
          passengers,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });
    }
    
    res.render('passengers/index', {
      title: 'Passengers - Space Mission Control',
      pageClass: 'passengers-page',
      passengers,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      },
      filters: { search, status, clearanceStatus },
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching passengers:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching passengers'
      });
    }
    req.flash('error', 'Error loading passengers');
    res.redirect('/dashboard');
  }
});

// GET /passengers/:id - View passenger profile
router.get('/:id', async (req, res) => {
  try {
    const passenger = await User.findById(req.params.id).select('-password');
    
    if (!passenger || passenger.role !== 'passenger') {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Passenger not found'
        });
      }
      req.flash('error', 'Passenger not found');
      return res.redirect('/passengers');
    }
    
    // Check if user can view this profile
    if (req.user.role === 'passenger' && req.user._id.toString() !== passenger._id.toString()) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
      req.flash('error', 'Access denied');
      return res.redirect('/dashboard');
    }
    
    // Get passenger's missions
    const missions = await Mission.find({
      'crew.user': passenger._id
    }).populate('missionCommander', 'firstName lastName').sort({ plannedLaunchDate: -1 });
    
    // Get medical assessments
    const medicalAssessments = await MedicalAssessment.find({
      patient: passenger._id
    }).populate('conductedBy', 'firstName lastName').sort({ assessmentDate: -1 }).limit(5);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: { passenger, missions, medicalAssessments }
      });
    }
    
    res.render('passengers/profile', {
      title: `${passenger.fullName} - Passenger Profile`,
      pageClass: 'passenger-profile-page',
      passenger,
      missions,
      medicalAssessments,
      isOwnProfile: req.user._id.toString() === passenger._id.toString(),
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching passenger:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching passenger'
      });
    }
    req.flash('error', 'Error loading passenger profile');
    res.redirect('/passengers');
  }
});

// GET /passengers/:id/edit - Edit passenger form
router.get('/:id/edit', async (req, res) => {
  try {
    const passenger = await User.findById(req.params.id).select('-password');
    
    if (!passenger || passenger.role !== 'passenger') {
      req.flash('error', 'Passenger not found');
      return res.redirect('/passengers');
    }
    
    // Check permissions
    const canEdit = req.user.role === 'admin' || 
                   req.user.role === 'mission_controller' || 
                   req.user._id.toString() === passenger._id.toString();
    
    if (!canEdit) {
      req.flash('error', 'Access denied');
      return res.redirect('/passengers');
    }
    
    res.render('passengers/edit', {
      title: `Edit ${passenger.fullName} - Space Mission Control`,
      pageClass: 'passenger-edit-page',
      passenger,
      isOwnProfile: req.user._id.toString() === passenger._id.toString(),
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error loading passenger edit form:', error);
    req.flash('error', 'Error loading edit form');
    res.redirect('/passengers');
  }
});

// PUT /passengers/:id - Update passenger
router.put('/:id', [
  body('firstName').trim().isLength({ min: 2, max: 50 }).withMessage('First name must be between 2 and 50 characters'),
  body('lastName').trim().isLength({ min: 2, max: 50 }).withMessage('Last name must be between 2 and 50 characters'),
  body('phoneNumber').optional().trim().isMobilePhone().withMessage('Invalid phone number'),
  body('dateOfBirth').optional().isISO8601().withMessage('Invalid date of birth'),
  body('nationality').optional().trim().isLength({ max: 50 }).withMessage('Nationality too long'),
  body('emergencyContact.name').optional().trim().isLength({ max: 100 }).withMessage('Emergency contact name too long'),
  body('emergencyContact.phoneNumber').optional().trim().isMobilePhone().withMessage('Invalid emergency contact phone'),
  body('emergencyContact.email').optional().isEmail().withMessage('Invalid emergency contact email')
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
      return res.redirect(`/passengers/${req.params.id}/edit`);
    }
    
    const passenger = await User.findById(req.params.id);
    
    if (!passenger || passenger.role !== 'passenger') {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Passenger not found'
        });
      }
      req.flash('error', 'Passenger not found');
      return res.redirect('/passengers');
    }
    
    // Check permissions
    const canEdit = req.user.role === 'admin' || 
                   req.user.role === 'mission_controller' || 
                   req.user._id.toString() === passenger._id.toString();
    
    if (!canEdit) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
      req.flash('error', 'Access denied');
      return res.redirect('/passengers');
    }
    
    // Update basic info
    passenger.firstName = req.body.firstName;
    passenger.lastName = req.body.lastName;
    passenger.phoneNumber = req.body.phoneNumber;
    passenger.nationality = req.body.nationality;
    
    if (req.body.dateOfBirth) {
      passenger.dateOfBirth = new Date(req.body.dateOfBirth);
    }
    
    // Update address
    if (req.body.address) {
      passenger.address = {
        street: req.body.address.street,
        city: req.body.address.city,
        state: req.body.address.state,
        country: req.body.address.country,
        zipCode: req.body.address.zipCode
      };
    }
    
    // Update emergency contact
    if (req.body.emergencyContact) {
      passenger.emergencyContact = {
        name: req.body.emergencyContact.name,
        relationship: req.body.emergencyContact.relationship,
        phoneNumber: req.body.emergencyContact.phoneNumber,
        email: req.body.emergencyContact.email
      };
    }
    
    // Update preferences
    if (req.body.preferences) {
      passenger.preferences = {
        notifications: {
          email: req.body.preferences.notifications?.email === 'true',
          sms: req.body.preferences.notifications?.sms === 'true'
        },
        dietary: req.body.preferences.dietary || [],
        accessibility: req.body.preferences.accessibility || []
      };
    }
    
    await passenger.save();
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        message: 'Profile updated successfully'
      });
    }
    
    req.flash('success', 'Profile updated successfully');
    res.redirect(`/passengers/${passenger._id}`);
  } catch (error) {
    console.error('Error updating passenger:', error);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error updating profile'
      });
    }
    
    req.flash('error', 'Error updating profile');
    res.redirect(`/passengers/${req.params.id}/edit`);
  }
});

// POST /passengers/:id/clearance - Update medical clearance (medical officers only)
router.post('/:id/clearance', requireRole(['admin', 'medical_officer']), [
  body('status').isIn(['pending', 'approved', 'rejected', 'expired']).withMessage('Invalid clearance status'),
  body('expiryDate').optional().isISO8601().withMessage('Invalid expiry date'),
  body('notes').optional().trim().isLength({ max: 500 }).withMessage('Notes too long')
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
    
    const passenger = await User.findById(req.params.id);
    
    if (!passenger || passenger.role !== 'passenger') {
      return res.status(404).json({
        success: false,
        message: 'Passenger not found'
      });
    }
    
    passenger.medicalClearance = {
      status: req.body.status,
      expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : undefined,
      notes: req.body.notes,
      approvedBy: req.user._id
    };
    
    await passenger.save();
    
    res.json({
      success: true,
      message: 'Medical clearance updated successfully'
    });
  } catch (error) {
    console.error('Error updating clearance:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating medical clearance'
    });
  }
});

// GET /passengers/search - Search passengers (API endpoint)
router.get('/search', requireRole(['admin', 'mission_controller', 'medical_officer']), async (req, res) => {
  try {
    const { q, limit = 10 } = req.query;
    
    if (!q || q.length < 2) {
      return res.json({
        success: true,
        data: []
      });
    }
    
    const passengers = await User.find({
      role: 'passenger',
      $or: [
        { firstName: { $regex: q, $options: 'i' } },
        { lastName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ]
    })
    .select('firstName lastName email medicalClearance')
    .limit(parseInt(limit));
    
    res.json({
      success: true,
      data: passengers
    });
  } catch (error) {
    console.error('Error searching passengers:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching passengers'
    });
  }
});

module.exports = router;
