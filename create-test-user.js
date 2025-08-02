const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
require('dotenv').config();

async function createTestUser() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ai-space');
    console.log('Connected to MongoDB');

    // Check if test user already exists
    const existingUser = await User.findOne({ email: 'test@example.com' });
    if (existingUser) {
      console.log('Test user already exists');
      process.exit(0);
    }

    // Create test user
    const hashedPassword = await bcrypt.hash('Test123!', 12);
    
    const testUser = new User({
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: hashedPassword,
      role: 'admin',
      status: 'Active',
      dateOfBirth: new Date('1990-01-01'),
      nationality: 'USA',
      emergencyContact: {
        name: 'Emergency Contact',
        relationship: 'Family',
        phone: '555-0123'
      },
      medicalInfo: {
        bloodType: 'O+',
        allergies: [],
        medications: [],
        conditions: []
      }
    });

    await testUser.save();
    console.log('Test user created successfully!');
    console.log('Email: test@example.com');
    console.log('Password: Test123!');
    
  } catch (error) {
    console.error('Error creating test user:', error);
  } finally {
    await mongoose.connection.close();
    process.exit(0);
  }
}

createTestUser();
