const express = require('express');
const User = require('../models/User');
const Mission = require('../models/Mission');
const RiskAnalysis = require('../models/RiskAnalysis');
const MedicalAssessment = require('../models/MedicalAssessment');

const router = express.Router();

// GET /dashboard
router.get('/', async (req, res) => {
  try {
    // Get dashboard statistics with defaults
    const stats = await getDashboardStats(req.user) || {
      missions: { total: 0, active: 0, upcoming: 0, completed: 0 },
      passengers: { total: 0, active: 0, pending: 0 },
      riskAnalyses: { total: 0, highRisk: 0, mediumRisk: 0, lowRisk: 0 },
      medicalAssessments: { total: 0, pending: 0, expiringSoon: 0 }
    };
    
    // Get recent activities with defaults
    const recentActivities = await getRecentActivities(req.user) || [];
    
    // Get user-specific data based on role with defaults
    const roleData = await getRoleSpecificData(req.user) || {};
    
    res.render('dashboard', {
      title: 'Dashboard - Space Mission Control',
      pageClass: 'dashboard-page',
      user: req.user,
      stats,
      recentActivities,
      roleData,
      messages: req.flash()
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    req.flash('error', 'Error loading dashboard');
    res.redirect('/');
  }
});

// GET /dashboard/stats - API endpoint for real-time stats
router.get('/stats', async (req, res) => {
  try {
    const stats = await getDashboardStats(req.user);
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics'
    });
  }
});

// GET /dashboard/activities - API endpoint for recent activities
router.get('/activities', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    
    const activities = await getRecentActivities(req.user, page, limit);
    
    res.json({
      success: true,
      data: activities
    });
  } catch (error) {
    console.error('Activities error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching activities'
    });
  }
});

// Helper function to get dashboard statistics
async function getDashboardStats(user) {
  const stats = {
    missions: {},
    passengers: {},
    riskAnalyses: {},
    medicalAssessments: {}
  };
  
  try {
    // Mission statistics
    const [totalMissions, activeMissions, upcomingMissions, completedMissions] = await Promise.all([
      Mission.countDocuments(),
      Mission.countDocuments({ status: 'active' }),
      Mission.countDocuments({ 
        status: 'scheduled',
        plannedLaunchDate: { $gte: new Date() }
      }),
      Mission.countDocuments({ status: 'completed' })
    ]);
    
    stats.missions = {
      total: totalMissions,
      active: activeMissions,
      upcoming: upcomingMissions,
      completed: completedMissions
    };
    
    // Passenger statistics
    const [totalPassengers, activePassengers, medicallyCleared] = await Promise.all([
      User.countDocuments({ role: 'passenger' }),
      User.countDocuments({ role: 'passenger', isActive: true }),
      User.countDocuments({ 
        role: 'passenger',
        'medicalClearance.status': 'approved',
        'medicalClearance.expiryDate': { $gt: new Date() }
      })
    ]);
    
    stats.passengers = {
      total: totalPassengers,
      active: activePassengers,
      medicallyCleared: medicallyCleared
    };
    
    // Risk analysis statistics
    const [totalRiskAnalyses, highRiskMissions, recentAnalyses] = await Promise.all([
      RiskAnalysis.countDocuments(),
      RiskAnalysis.countDocuments({ 
        riskLevel: { $in: ['high', 'very_high', 'critical'] }
      }),
      RiskAnalysis.countDocuments({
        analysisDate: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      })
    ]);
    
    stats.riskAnalyses = {
      total: totalRiskAnalyses,
      highRisk: highRiskMissions,
      recent: recentAnalyses
    };
    
    // Medical assessment statistics
    const [totalAssessments, pendingAssessments, expiringSoon] = await Promise.all([
      MedicalAssessment.countDocuments(),
      MedicalAssessment.countDocuments({ 
        clearanceStatus: 'pending' 
      }),
      MedicalAssessment.countDocuments({
        clearanceStatus: { $in: ['cleared', 'cleared_with_conditions'] },
        clearanceValidUntil: { 
          $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          $gt: new Date()
        }
      })
    ]);
    
    stats.medicalAssessments = {
      total: totalAssessments,
      pending: pendingAssessments,
      expiringSoon: expiringSoon
    };
    
    return stats;
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return stats;
  }
}

// Helper function to get recent activities
async function getRecentActivities(user, page = 1, limit = 10) {
  try {
    const activities = [];
    
    // Get recent missions
    const recentMissions = await Mission.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('missionCommander', 'firstName lastName');
    
    recentMissions.forEach(mission => {
      activities.push({
        type: 'mission',
        action: 'created',
        description: `Mission ${mission.missionCode} was created`,
        timestamp: mission.createdAt,
        data: {
          missionCode: mission.missionCode,
          name: mission.name,
          commander: mission.missionCommander?.fullName
        }
      });
    });
    
    // Get recent risk analyses
    const recentAnalyses = await RiskAnalysis.find()
      .sort({ analysisDate: -1 })
      .limit(5)
      .populate('mission', 'missionCode name')
      .populate('conductedBy', 'firstName lastName');
    
    recentAnalyses.forEach(analysis => {
      activities.push({
        type: 'risk_analysis',
        action: 'conducted',
        description: `Risk analysis completed for ${analysis.mission?.missionCode}`,
        timestamp: analysis.analysisDate,
        data: {
          analysisId: analysis.analysisId,
          riskLevel: analysis.riskLevel,
          mission: analysis.mission?.name,
          conductor: analysis.conductedBy?.fullName
        }
      });
    });
    
    // Get recent medical assessments
    const recentAssessments = await MedicalAssessment.find()
      .sort({ assessmentDate: -1 })
      .limit(5)
      .populate('patient', 'firstName lastName')
      .populate('conductedBy', 'firstName lastName');
    
    recentAssessments.forEach(assessment => {
      activities.push({
        type: 'medical_assessment',
        action: 'completed',
        description: `Medical assessment completed for ${assessment.patient?.fullName}`,
        timestamp: assessment.assessmentDate,
        data: {
          assessmentType: assessment.assessmentType,
          clearanceStatus: assessment.clearanceStatus,
          patient: assessment.patient?.fullName,
          conductor: assessment.conductedBy?.fullName
        }
      });
    });
    
    // Sort all activities by timestamp and paginate
    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    return activities.slice(startIndex, endIndex);
  } catch (error) {
    console.error('Error fetching recent activities:', error);
    return [];
  }
}

// Helper function to get role-specific data
async function getRoleSpecificData(user) {
  try {
    switch (user.role) {
      case 'admin':
        return await getAdminData();
      case 'mission_controller':
        return await getMissionControllerData(user);
      case 'medical_officer':
        return await getMedicalOfficerData(user);
      case 'passenger':
        return await getPassengerData(user);
      default:
        return {};
    }
  } catch (error) {
    console.error('Error fetching role-specific data:', error);
    return {};
  }
}

async function getAdminData() {
  // System health, user management data
  return {
    systemHealth: {
      database: 'healthy',
      services: 'operational',
      lastBackup: new Date()
    },
    userStats: {
      newUsers: await User.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }),
      activeUsers: await User.countDocuments({ isActive: true })
    }
  };
}

async function getMissionControllerData(user) {
  // Missions they're controlling, upcoming launches
  return {
    myMissions: await Mission.find({ missionCommander: user._id })
      .sort({ plannedLaunchDate: 1 })
      .limit(5),
    upcomingLaunches: await Mission.find({
      status: 'scheduled',
      plannedLaunchDate: { 
        $gte: new Date(),
        $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    }).sort({ plannedLaunchDate: 1 })
  };
}

async function getMedicalOfficerData(user) {
  // Pending assessments, expiring clearances
  return {
    pendingAssessments: await MedicalAssessment.find({
      clearanceStatus: 'pending'
    }).populate('patient', 'firstName lastName').limit(5),
    expiringClearances: await MedicalAssessment.findExpiringClearances(30)
      .populate('patient', 'firstName lastName').limit(5)
  };
}

async function getPassengerData(user) {
  // Their missions, medical status, upcoming flights
  return {
    myMissions: await Mission.find({
      'crew.user': user._id
    }).sort({ plannedLaunchDate: 1 }).limit(5),
    medicalStatus: user.medicalClearance,
    nextFlight: await Mission.findOne({
      'crew.user': user._id,
      status: 'scheduled',
      plannedLaunchDate: { $gte: new Date() }
    }).sort({ plannedLaunchDate: 1 })
  };
}

module.exports = router;
