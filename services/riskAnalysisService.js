const axios = require('axios');

/**
 * AI-powered Risk Analysis Service
 * Generates comprehensive risk assessments for space missions
 */
class RiskAnalysisService {
  constructor() {
    this.weatherApiKey = process.env.WEATHER_API_KEY;
    this.riskApiKey = process.env.RISK_ANALYSIS_API_KEY;
  }

  /**
   * Generate comprehensive risk analysis for a mission
   */
  async generateRiskAnalysis(mission, analysisType) {
    try {
      const analysisData = {
        analysisDate: new Date(),
        analysisType,
        overallRiskScore: 0,
        riskLevel: 'medium',
        riskCategories: {
          technical: { score: 0, factors: [] },
          environmental: { score: 0, factors: [] },
          human: { score: 0, factors: [] },
          operational: { score: 0, factors: [] }
        },
        weatherRisk: {},
        aiAnalysis: {},
        riskMatrix: [],
        recommendations: [],
        goNoGoRecommendation: {
          decision: 'conditional_go',
          rationale: 'Pending detailed analysis',
          conditions: []
        }
      };

      // Generate technical risk assessment
      analysisData.riskCategories.technical = await this.assessTechnicalRisks(mission);
      
      // Generate environmental risk assessment
      analysisData.riskCategories.environmental = await this.assessEnvironmentalRisks(mission);
      
      // Generate human factors risk assessment
      analysisData.riskCategories.human = await this.assessHumanFactorsRisks(mission);
      
      // Generate operational risk assessment
      analysisData.riskCategories.operational = await this.assessOperationalRisks(mission);
      
      // Get weather data and assessment
      analysisData.weatherRisk = await this.assessWeatherRisks(mission);
      
      // Calculate overall risk score
      analysisData.overallRiskScore = this.calculateOverallRiskScore(analysisData.riskCategories, analysisData.weatherRisk);
      
      // Determine risk level
      analysisData.riskLevel = this.determineRiskLevel(analysisData.overallRiskScore);
      
      // Generate AI analysis
      analysisData.aiAnalysis = await this.generateAIAnalysis(mission, analysisData);
      
      // Create risk matrix
      analysisData.riskMatrix = this.createRiskMatrix(analysisData.riskCategories);
      
      // Generate recommendations
      analysisData.recommendations = this.generateRecommendations(analysisData);
      
      // Determine go/no-go recommendation
      analysisData.goNoGoRecommendation = this.determineGoNoGo(analysisData);

      return analysisData;
    } catch (error) {
      console.error('Error generating risk analysis:', error);
      throw error;
    }
  }

  /**
   * Assess technical risks
   */
  async assessTechnicalRisks(mission) {
    const factors = [];
    let totalScore = 0;

    // Vehicle age and maintenance
    if (mission.vehicle && mission.vehicle.lastMaintenance) {
      const daysSinceMaintenance = Math.floor((new Date() - new Date(mission.vehicle.lastMaintenance)) / (1000 * 60 * 60 * 24));
      const maintenanceScore = Math.min(daysSinceMaintenance / 30 * 20, 50);
      
      factors.push({
        name: 'Vehicle Maintenance',
        description: `Last maintenance: ${daysSinceMaintenance} days ago`,
        probability: maintenanceScore,
        impact: 80,
        riskScore: maintenanceScore * 0.8,
        mitigation: 'Conduct pre-flight inspection and maintenance if required',
        status: 'identified'
      });
      
      totalScore += maintenanceScore * 0.8;
    }

    // Mission complexity based on type
    const complexityScores = {
      'suborbital': 15,
      'orbital': 35,
      'space_station': 45,
      'lunar': 70,
      'mars': 85,
      'research': 25
    };
    
    const complexityScore = complexityScores[mission.type] || 30;
    factors.push({
      name: 'Mission Complexity',
      description: `${mission.type} mission complexity assessment`,
      probability: 60,
      impact: complexityScore,
      riskScore: 0.6 * complexityScore,
      mitigation: 'Enhanced pre-flight testing and crew training',
      status: 'assessed'
    });
    
    totalScore += 0.6 * complexityScore;

    // Duration risk
    if (mission.estimatedDuration > 168) { // More than 7 days
      const durationScore = Math.min((mission.estimatedDuration - 168) / 168 * 30, 40);
      factors.push({
        name: 'Extended Duration',
        description: `Mission duration: ${mission.estimatedDuration} hours`,
        probability: 40,
        impact: durationScore + 30,
        riskScore: 0.4 * (durationScore + 30),
        mitigation: 'Additional life support systems and emergency protocols',
        status: 'identified'
      });
      
      totalScore += 0.4 * (durationScore + 30);
    }

    return {
      score: Math.min(totalScore / factors.length, 100),
      factors
    };
  }

  /**
   * Assess environmental risks
   */
  async assessEnvironmentalRisks(mission) {
    const factors = [];
    let totalScore = 0;

    // Launch date proximity assessment
    const daysUntilLaunch = Math.floor((new Date(mission.plannedLaunchDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilLaunch < 7) {
      const urgencyScore = (7 - daysUntilLaunch) * 10;
      factors.push({
        name: 'Launch Window Pressure',
        description: `Launch in ${daysUntilLaunch} days`,
        probability: 70,
        impact: urgencyScore,
        riskScore: 0.7 * urgencyScore,
        mitigation: 'Accelerated weather monitoring and backup date planning',
        status: 'monitored'
      });
      
      totalScore += 0.7 * urgencyScore;
    }

    // Seasonal considerations
    const launchMonth = new Date(mission.plannedLaunchDate).getMonth();
    const seasonalRisk = this.getSeasonalRisk(launchMonth, mission.launchSite);
    
    factors.push({
      name: 'Seasonal Weather Patterns',
      description: seasonalRisk.description,
      probability: seasonalRisk.probability,
      impact: seasonalRisk.impact,
      riskScore: seasonalRisk.probability * seasonalRisk.impact / 100,
      mitigation: 'Extended weather monitoring and flexible launch windows',
      status: 'assessed'
    });
    
    totalScore += seasonalRisk.probability * seasonalRisk.impact / 100;

    // Space weather (solar activity)
    const spaceWeatherScore = Math.random() * 40 + 10; // Simulated space weather risk
    factors.push({
      name: 'Space Weather',
      description: 'Solar activity and radiation levels',
      probability: 30,
      impact: spaceWeatherScore,
      riskScore: 0.3 * spaceWeatherScore,
      mitigation: 'Monitor solar activity and adjust mission timing if necessary',
      status: 'monitored'
    });
    
    totalScore += 0.3 * spaceWeatherScore;

    return {
      score: Math.min(totalScore / factors.length, 100),
      factors
    };
  }

  /**
   * Assess human factors risks
   */
  async assessHumanFactorsRisks(mission) {
    const factors = [];
    let totalScore = 0;

    // Crew size and experience
    const crewSize = mission.crew ? mission.crew.length : 0;
    const passengerCount = mission.crew ? mission.crew.filter(c => c.role === 'passenger').length : 0;
    
    if (passengerCount > 0) {
      const passengerRiskScore = Math.min(passengerCount * 5, 30);
      factors.push({
        name: 'Passenger Safety',
        description: `${passengerCount} passengers on mission`,
        probability: 25,
        impact: passengerRiskScore + 40,
        riskScore: 0.25 * (passengerRiskScore + 40),
        mitigation: 'Enhanced safety briefings and emergency procedures',
        status: 'assessed'
      });
      
      totalScore += 0.25 * (passengerRiskScore + 40);
    }

    // Medical clearance status
    // This would normally check actual clearance data
    const medicalRiskScore = Math.random() * 20 + 5;
    factors.push({
      name: 'Medical Fitness',
      description: 'Crew medical clearance status',
      probability: 15,
      impact: medicalRiskScore + 25,
      riskScore: 0.15 * (medicalRiskScore + 25),
      mitigation: 'Verify all medical clearances and conduct pre-flight medical checks',
      status: 'requires_attention'
    });
    
    totalScore += 0.15 * (medicalRiskScore + 25);

    // Training and preparedness
    const trainingScore = Math.random() * 15 + 5;
    factors.push({
      name: 'Crew Training',
      description: 'Training completion and proficiency levels',
      probability: 20,
      impact: trainingScore + 20,
      riskScore: 0.2 * (trainingScore + 20),
      mitigation: 'Additional training sessions and emergency drills',
      status: 'monitored'
    });
    
    totalScore += 0.2 * (trainingScore + 20);

    return {
      score: Math.min(totalScore / factors.length, 100),
      factors
    };
  }

  /**
   * Assess operational risks
   */
  async assessOperationalRisks(mission) {
    const factors = [];
    let totalScore = 0;

    // Communication windows
    const commRiskScore = mission.communicationWindows && mission.communicationWindows.length > 0 ? 10 : 35;
    factors.push({
      name: 'Communication Coverage',
      description: 'Communication window availability',
      probability: 30,
      impact: commRiskScore,
      riskScore: 0.3 * commRiskScore,
      mitigation: 'Establish redundant communication channels',
      status: 'assessed'
    });
    
    totalScore += 0.3 * commRiskScore;

    // Ground support readiness
    const supportScore = Math.random() * 20 + 10;
    factors.push({
      name: 'Ground Support',
      description: 'Ground control and support team readiness',
      probability: 25,
      impact: supportScore + 15,
      riskScore: 0.25 * (supportScore + 15),
      mitigation: 'Verify ground support systems and backup procedures',
      status: 'monitored'
    });
    
    totalScore += 0.25 * (supportScore + 15);

    // Emergency response capability
    const emergencyScore = Math.random() * 15 + 10;
    factors.push({
      name: 'Emergency Response',
      description: 'Emergency response and recovery capabilities',
      probability: 15,
      impact: emergencyScore + 35,
      riskScore: 0.15 * (emergencyScore + 35),
      mitigation: 'Review and test emergency response procedures',
      status: 'assessed'
    });
    
    totalScore += 0.15 * (emergencyScore + 35);

    return {
      score: Math.min(totalScore / factors.length, 100),
      factors
    };
  }

  /**
   * Assess weather risks
   */
  async assessWeatherRisks(mission) {
    try {
      // Simulate weather data (in production, this would call a real weather API)
      const currentConditions = {
        temperature: Math.random() * 30 + 10, // 10-40°C
        humidity: Math.random() * 60 + 30,    // 30-90%
        windSpeed: Math.random() * 25,        // 0-25 m/s
        windDirection: Math.random() * 360,
        pressure: Math.random() * 50 + 1000,  // 1000-1050 hPa
        visibility: Math.random() * 10 + 5,   // 5-15 km
        precipitation: Math.random() * 5,     // 0-5 mm
        cloudCover: Math.random() * 100       // 0-100%
      };

      // Generate forecast
      const forecast = [];
      for (let i = 0; i < 5; i++) {
        forecast.push({
          datetime: new Date(Date.now() + i * 24 * 60 * 60 * 1000),
          temperature: currentConditions.temperature + (Math.random() - 0.5) * 10,
          windSpeed: Math.max(0, currentConditions.windSpeed + (Math.random() - 0.5) * 10),
          precipitation: Math.max(0, Math.random() * 8),
          conditions: this.getWeatherCondition(Math.random()),
          riskLevel: this.getWeatherRiskLevel(Math.random())
        });
      }

      // Calculate weather score
      const windRisk = Math.min(currentConditions.windSpeed * 2, 50);
      const precipitationRisk = currentConditions.precipitation * 10;
      const visibilityRisk = Math.max(0, (10 - currentConditions.visibility) * 5);
      
      const weatherScore = (windRisk + precipitationRisk + visibilityRisk) / 3;

      return {
        currentConditions,
        forecast,
        weatherScore: Math.min(weatherScore, 100),
        recommendedAction: this.getWeatherRecommendation(weatherScore)
      };
    } catch (error) {
      console.error('Error fetching weather data:', error);
      return {
        currentConditions: {},
        forecast: [],
        weatherScore: 30,
        recommendedAction: 'Monitor weather conditions closely'
      };
    }
  }

  /**
   * Generate AI analysis
   */
  async generateAIAnalysis(mission, analysisData) {
    // Simulate AI analysis (in production, this might call an ML service)
    const confidence = Math.random() * 30 + 70; // 70-100%
    
    const recommendations = [
      'Monitor weather conditions continuously',
      'Verify all system redundancies',
      'Conduct final crew briefing',
      'Review emergency procedures'
    ];

    // Add specific recommendations based on risk levels
    Object.entries(analysisData.riskCategories).forEach(([category, data]) => {
      if (data.score > 50) {
        recommendations.push(`Address high-risk factors in ${category} category`);
      }
    });

    const successProbability = Math.max(0, 100 - analysisData.overallRiskScore);

    return {
      algorithmVersion: '2.1.0',
      confidence: Math.round(confidence),
      recommendations,
      predictedOutcome: {
        successProbability: Math.round(successProbability),
        riskFactors: this.extractTopRiskFactors(analysisData.riskCategories),
        mitigationSuggestions: [
          'Implement additional safety protocols',
          'Increase monitoring frequency',
          'Prepare contingency plans'
        ]
      },
      anomaliesDetected: []
    };
  }

  /**
   * Calculate overall risk score
   */
  calculateOverallRiskScore(riskCategories, weatherRisk) {
    const categoryScores = Object.values(riskCategories).map(cat => cat.score);
    const averageCategoryScore = categoryScores.reduce((a, b) => a + b, 0) / categoryScores.length;
    
    // Weight the scores: 70% category average, 30% weather
    return Math.round(averageCategoryScore * 0.7 + (weatherRisk.weatherScore || 0) * 0.3);
  }

  /**
   * Determine risk level from score
   */
  determineRiskLevel(score) {
    if (score < 20) return 'very_low';
    if (score < 40) return 'low';
    if (score < 60) return 'medium';
    if (score < 80) return 'high';
    if (score < 95) return 'very_high';
    return 'critical';
  }

  /**
   * Create risk matrix
   */
  createRiskMatrix(riskCategories) {
    const matrix = [];
    let riskId = 1;

    Object.entries(riskCategories).forEach(([category, data]) => {
      data.factors.forEach(factor => {
        matrix.push({
          riskId: `R${String(riskId).padStart(3, '0')}`,
          category: category,
          description: factor.description,
          probability: this.scoreToProbability(factor.probability),
          impact: this.scoreToImpact(factor.impact),
          riskRating: this.calculateRiskRating(factor.probability, factor.impact),
          owner: 'Mission Control',
          mitigation: factor.mitigation,
          status: factor.status,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
        });
        riskId++;
      });
    });

    return matrix;
  }

  /**
   * Generate recommendations
   */
  generateRecommendations(analysisData) {
    const recommendations = [];
    
    // Add recommendations based on overall risk level
    switch (analysisData.riskLevel) {
      case 'very_high':
      case 'critical':
        recommendations.push({
          priority: 'critical',
          category: 'safety',
          description: 'Consider postponing mission until risks are mitigated',
          implementation: 'Conduct comprehensive risk mitigation review',
          timeline: 'Immediate',
          responsible: 'Mission Director',
          status: 'pending'
        });
        break;
      case 'high':
        recommendations.push({
          priority: 'high',
          category: 'safety',
          description: 'Implement additional safety measures before launch',
          implementation: 'Review and enhance safety protocols',
          timeline: '48 hours',
          responsible: 'Safety Officer',
          status: 'pending'
        });
        break;
    }

    // Add category-specific recommendations
    Object.entries(analysisData.riskCategories).forEach(([category, data]) => {
      if (data.score > 50) {
        recommendations.push({
          priority: 'medium',
          category: category,
          description: `Address elevated ${category} risks`,
          implementation: `Review ${category} procedures and implement mitigations`,
          timeline: '24 hours',
          responsible: 'Department Lead',
          status: 'pending'
        });
      }
    });

    return recommendations;
  }

  /**
   * Determine go/no-go recommendation
   */
  determineGoNoGo(analysisData) {
    const score = analysisData.overallRiskScore;
    
    if (score >= 85) {
      return {
        decision: 'no_go',
        rationale: 'Risk level too high for safe mission execution',
        conditions: ['Mitigate critical risks', 'Conduct new risk assessment'],
        reviewDate: new Date(Date.now() + 24 * 60 * 60 * 1000)
      };
    } else if (score >= 65) {
      return {
        decision: 'conditional_go',
        rationale: 'Mission can proceed with enhanced monitoring and safety measures',
        conditions: [
          'Implement all recommended mitigations',
          'Increase monitoring frequency',
          'Prepare abort procedures'
        ],
        reviewDate: new Date(Date.now() + 12 * 60 * 60 * 1000)
      };
    } else if (score >= 40) {
      return {
        decision: 'conditional_go',
        rationale: 'Mission approved with standard precautions',
        conditions: ['Monitor identified risks', 'Follow standard procedures'],
        reviewDate: new Date(Date.now() + 6 * 60 * 60 * 1000)
      };
    } else {
      return {
        decision: 'go',
        rationale: 'Low risk level - mission cleared for execution',
        conditions: ['Standard monitoring protocols'],
        reviewDate: new Date(Date.now() + 2 * 60 * 60 * 1000)
      };
    }
  }

  /**
   * Helper methods
   */
  getSeasonalRisk(month, launchSite) {
    // Simplified seasonal risk assessment
    const risks = {
      winter: { probability: 60, impact: 40, description: 'Winter weather patterns' },
      spring: { probability: 40, impact: 30, description: 'Variable spring conditions' },
      summer: { probability: 30, impact: 35, description: 'Summer thunderstorms' },
      autumn: { probability: 45, impact: 25, description: 'Autumn weather transitions' }
    };

    let season = 'spring';
    if (month >= 11 || month <= 1) season = 'winter';
    else if (month >= 2 && month <= 4) season = 'spring';
    else if (month >= 5 && month <= 7) season = 'summer';
    else season = 'autumn';

    return risks[season];
  }

  getWeatherCondition(random) {
    if (random < 0.3) return 'Clear';
    if (random < 0.5) return 'Partly Cloudy';
    if (random < 0.7) return 'Cloudy';
    if (random < 0.85) return 'Light Rain';
    return 'Thunderstorms';
  }

  getWeatherRiskLevel(random) {
    if (random < 0.4) return 'low';
    if (random < 0.7) return 'medium';
    return 'high';
  }

  getWeatherRecommendation(score) {
    if (score < 20) return 'Weather conditions favorable for launch';
    if (score < 40) return 'Monitor weather conditions';
    if (score < 60) return 'Weather conditions marginal - consider delay';
    return 'Weather conditions unfavorable - recommend postponement';
  }

  scoreToProbability(score) {
    if (score < 20) return 'very_low';
    if (score < 40) return 'low';
    if (score < 60) return 'medium';
    if (score < 80) return 'high';
    return 'very_high';
  }

  scoreToImpact(score) {
    if (score < 20) return 'negligible';
    if (score < 40) return 'minor';
    if (score < 60) return 'moderate';
    if (score < 80) return 'major';
    return 'catastrophic';
  }

  calculateRiskRating(probability, impact) {
    const score = probability * impact / 100;
    if (score < 10) return 'very_low';
    if (score < 25) return 'low';
    if (score < 50) return 'medium';
    if (score < 75) return 'high';
    if (score < 90) return 'very_high';
    return 'critical';
  }

  extractTopRiskFactors(riskCategories) {
    const allFactors = [];
    Object.values(riskCategories).forEach(category => {
      allFactors.push(...category.factors);
    });
    
    return allFactors
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 5)
      .map(factor => factor.name);
  }

  /**
   * Update real-time risk data
   */
  async updateRealTimeData(analysis) {
    // This would typically fetch real-time data from various sources
    const updates = {
      overallRiskScore: analysis.overallRiskScore + (Math.random() - 0.5) * 5,
      weatherRisk: await this.assessWeatherRisks(analysis.mission),
      monitoringPoints: [
        {
          parameter: 'Wind Speed',
          currentValue: Math.random() * 20,
          threshold: 15,
          alertLevel: 'normal',
          action: 'Continue monitoring'
        },
        {
          parameter: 'System Temperature',
          currentValue: Math.random() * 10 + 70,
          threshold: 85,
          alertLevel: 'normal',
          action: 'Continue monitoring'
        }
      ]
    };

    return updates;
  }
}

module.exports = new RiskAnalysisService();
