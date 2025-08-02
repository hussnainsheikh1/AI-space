const express = require('express');
const multer = require('multer');
const path = require('path');
const { body, validationResult } = require('express-validator');
const MedicalAssessment = require('../models/MedicalAssessment');
const User = require('../models/User');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/medical/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images and documents are allowed'));
    }
  }
});

// GET /medical - List medical assessments
router.get('/', requireRole(['admin', 'medical_officer', 'mission_controller']), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const patientId = req.query.patient;
    const assessmentType = req.query.assessmentType;
    const clearanceStatus = req.query.clearanceStatus;
    
    // Build query
    const query = {};
    if (patientId) query.patient = patientId;
    if (assessmentType) query.assessmentType = assessmentType;
    if (clearanceStatus) query.clearanceStatus = clearanceStatus;
    
    const assessments = await MedicalAssessment.find(query)
      .populate('patient', 'firstName lastName email')
      .populate('conductedBy', 'firstName lastName')
      .sort({ assessmentDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await MedicalAssessment.countDocuments(query);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: {
          assessments,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });
    }
    
    // Get patients for filter dropdown
    const patients = await User.find({ role: 'passenger', isActive: true })
      .select('firstName lastName')
      .sort({ lastName: 1 });
    
    res.render('medical/index', {
      title: 'Medical Assessments - Space Mission Control',
      pageClass: 'medical-page',
      assessments,
      patients,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      },
      filters: { patientId, assessmentType, clearanceStatus },
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching medical assessments:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching medical assessments'
      });
    }
    req.flash('error', 'Error loading medical assessments');
    res.redirect('/dashboard');
  }
});

// GET /medical/new - Create medical assessment form
router.get('/new', requireRole(['admin', 'medical_officer']), async (req, res) => {
  try {
    const patients = await User.find({ role: 'passenger', isActive: true })
      .select('firstName lastName email')
      .sort({ lastName: 1 });
    
    const patientId = req.query.patient;
    let selectedPatient = null;
    
    if (patientId) {
      selectedPatient = await User.findById(patientId).select('firstName lastName email');
    }
    
    res.render('medical/new', {
      title: 'New Medical Assessment - Space Mission Control',
      pageClass: 'medical-form-page',
      patients,
      selectedPatient,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error loading medical assessment form:', error);
    req.flash('error', 'Error loading form');
    res.redirect('/medical');
  }
});

// POST /medical - Create new medical assessment
router.post('/', requireRole(['admin', 'medical_officer']), upload.array('attachments', 5), [
  body('patient').isMongoId().withMessage('Invalid patient ID'),
  body('assessmentType').isIn(['pre_flight', 'post_flight', 'routine', 'emergency', 'fitness_check']).withMessage('Invalid assessment type'),
  body('clearanceStatus').isIn(['cleared', 'cleared_with_conditions', 'not_cleared', 'requires_follow_up']).withMessage('Invalid clearance status'),
  body('overallAssessment').trim().notEmpty().withMessage('Overall assessment is required')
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
      return res.redirect('/medical/new');
    }
    
    const patient = await User.findById(req.body.patient);
    if (!patient || patient.role !== 'passenger') {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Patient not found'
        });
      }
      req.flash('error', 'Patient not found');
      return res.redirect('/medical/new');
    }
    
    // Prepare assessment data
    const assessmentData = {
      patient: patient._id,
      assessmentType: req.body.assessmentType,
      conductedBy: req.user._id,
      clearanceStatus: req.body.clearanceStatus,
      overallAssessment: req.body.overallAssessment
    };
    
    // Add vital signs if provided
    if (req.body.vitalSigns) {
      assessmentData.vitalSigns = {
        height: req.body.vitalSigns.height ? {
          value: parseFloat(req.body.vitalSigns.height),
          unit: 'cm'
        } : undefined,
        weight: req.body.vitalSigns.weight ? {
          value: parseFloat(req.body.vitalSigns.weight),
          unit: 'kg'
        } : undefined,
        bloodPressure: (req.body.vitalSigns.systolic && req.body.vitalSigns.diastolic) ? {
          systolic: parseInt(req.body.vitalSigns.systolic),
          diastolic: parseInt(req.body.vitalSigns.diastolic),
          unit: 'mmHg'
        } : undefined,
        heartRate: req.body.vitalSigns.heartRate ? {
          value: parseInt(req.body.vitalSigns.heartRate),
          unit: 'bpm'
        } : undefined,
        temperature: req.body.vitalSigns.temperature ? {
          value: parseFloat(req.body.vitalSigns.temperature),
          unit: 'C'
        } : undefined,
        oxygenSaturation: req.body.vitalSigns.oxygenSaturation ? {
          value: parseInt(req.body.vitalSigns.oxygenSaturation),
          unit: '%'
        } : undefined
      };
    }
    
    // Add clearance validity if status is cleared
    if (req.body.clearanceStatus === 'cleared' || req.body.clearanceStatus === 'cleared_with_conditions') {
      if (req.body.clearanceValidUntil) {
        assessmentData.clearanceValidUntil = new Date(req.body.clearanceValidUntil);
      } else {
        // Default to 1 year from now
        const oneYearFromNow = new Date();
        oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
        assessmentData.clearanceValidUntil = oneYearFromNow;
      }
    }
    
    // Add recommendations if provided
    if (req.body.recommendations) {
      assessmentData.recommendations = Array.isArray(req.body.recommendations) 
        ? req.body.recommendations 
        : [req.body.recommendations];
    }
    
    // Add restrictions if provided
    if (req.body.restrictions) {
      assessmentData.restrictions = Array.isArray(req.body.restrictions)
        ? req.body.restrictions
        : [req.body.restrictions];
    }
    
    // Add file attachments
    if (req.files && req.files.length > 0) {
      assessmentData.attachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        mimeType: file.mimetype,
        size: file.size
      }));
    }
    
    const assessment = new MedicalAssessment(assessmentData);
    await assessment.save();
    
    // Update patient's medical clearance status
    patient.medicalClearance = {
      status: assessment.clearanceStatus === 'cleared' || assessment.clearanceStatus === 'cleared_with_conditions' 
        ? 'approved' 
        : assessment.clearanceStatus === 'not_cleared' 
        ? 'rejected' 
        : 'pending',
      expiryDate: assessment.clearanceValidUntil,
      notes: assessment.overallAssessment,
      approvedBy: req.user._id
    };
    
    await patient.save();
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(201).json({
        success: true,
        message: 'Medical assessment created successfully',
        data: assessment
      });
    }
    
    req.flash('success', 'Medical assessment created successfully');
    res.redirect(`/medical/${assessment._id}`);
  } catch (error) {
    console.error('Error creating medical assessment:', error);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error creating medical assessment'
      });
    }
    
    req.flash('error', 'Error creating medical assessment');
    res.redirect('/medical/new');
  }
});

// GET /medical/:id - View medical assessment details
router.get('/:id', async (req, res) => {
  try {
    const assessment = await MedicalAssessment.findById(req.params.id)
      .populate('patient', 'firstName lastName email dateOfBirth')
      .populate('conductedBy', 'firstName lastName')
      .populate('digitalSignature.signedBy', 'firstName lastName');
    
    if (!assessment) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(404).json({
          success: false,
          message: 'Medical assessment not found'
        });
      }
      req.flash('error', 'Medical assessment not found');
      return res.redirect('/medical');
    }
    
    // Check permissions - only medical officers, admins, and the patient can view
    const canView = req.user.role === 'admin' || 
                   req.user.role === 'medical_officer' ||
                   req.user.role === 'mission_controller' ||
                   req.user._id.toString() === assessment.patient._id.toString();
    
    if (!canView) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }
      req.flash('error', 'Access denied');
      return res.redirect('/medical');
    }
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        data: assessment
      });
    }
    
    res.render('medical/detail', {
      title: `Medical Assessment - ${assessment.patient.fullName}`,
      pageClass: 'medical-detail-page',
      assessment,
      canEdit: req.user.role === 'admin' || req.user.role === 'medical_officer',
      messages: req.flash()
    });
  } catch (error) {
    console.error('Error fetching medical assessment:', error);
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Error fetching medical assessment'
      });
    }
    req.flash('error', 'Error loading medical assessment');
    res.redirect('/medical');
  }
});

// GET /medical/patient/:patientId - Get medical history for a patient
router.get('/patient/:patientId', async (req, res) => {
  try {
    const patient = await User.findById(req.params.patientId);
    
    if (!patient || patient.role !== 'passenger') {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }
    
    // Check permissions
    const canView = req.user.role === 'admin' || 
                   req.user.role === 'medical_officer' ||
                   req.user.role === 'mission_controller' ||
                   req.user._id.toString() === patient._id.toString();
    
    if (!canView) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    const assessments = await MedicalAssessment.find({ patient: patient._id })
      .populate('conductedBy', 'firstName lastName')
      .sort({ assessmentDate: -1 });
    
    res.json({
      success: true,
      data: {
        patient: {
          id: patient._id,
          name: patient.fullName,
          email: patient.email,
          medicalClearance: patient.medicalClearance
        },
        assessments
      }
    });
  } catch (error) {
    console.error('Error fetching patient medical history:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching medical history'
    });
  }
});

// POST /medical/:id/sign - Digital signature for assessment
router.post('/:id/sign', requireRole(['admin', 'medical_officer']), async (req, res) => {
  try {
    const assessment = await MedicalAssessment.findById(req.params.id);
    
    if (!assessment) {
      return res.status(404).json({
        success: false,
        message: 'Medical assessment not found'
      });
    }
    
    // Only the conductor can sign
    if (assessment.conductedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only the assessment conductor can sign this assessment'
      });
    }
    
    assessment.digitalSignature = {
      signed: true,
      signedAt: new Date(),
      signedBy: req.user._id
    };
    
    await assessment.save();
    
    res.json({
      success: true,
      message: 'Assessment signed successfully'
    });
  } catch (error) {
    console.error('Error signing assessment:', error);
    res.status(500).json({
      success: false,
      message: 'Error signing assessment'
    });
  }
});

module.exports = router;
