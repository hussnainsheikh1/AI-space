const express = require('express');
const passport = require('passport');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { ensureGuest, generateJWT, rateLimit } = require('../middleware/auth');

const router = express.Router();

// Rate limiting for auth routes
const authRateLimit = rateLimit(10, 15 * 60 * 1000); // 10 requests per 15 minutes

// Validation rules
const registerValidation = [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please enter a valid email address'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    })
];

const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please enter a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// GET /auth/login
router.get('/login', ensureGuest, (req, res) => {
  res.render('auth/login', {
    title: 'Login - Space Mission Control',
    pageClass: 'auth-page',
    messages: req.flash(),
    googleOAuthEnabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  });
});

// POST /auth/login
router.post('/login', authRateLimit, loginValidation, (req, res, next) => {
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
    return res.redirect('/auth/login');
  }
  
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      console.error('Login error:', err);
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(500).json({
          success: false,
          message: 'Server error during login'
        });
      }
      req.flash('error', 'An error occurred during login');
      return res.redirect('/auth/login');
    }
    
    if (!user) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(401).json({
          success: false,
          message: info.message || 'Invalid credentials'
        });
      }
      req.flash('error', info.message);
      return res.redirect('/auth/login');
    }
    
    req.logIn(user, (err) => {
      if (err) {
        console.error('Session error:', err);
        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
          return res.status(500).json({
            success: false,
            message: 'Session error'
          });
        }
        req.flash('error', 'Session error');
        return res.redirect('/auth/login');
      }
      
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        const token = generateJWT(user);
        return res.json({
          success: true,
          message: 'Login successful',
          token,
          user: {
            id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role
          }
        });
      }
      
      req.flash('success', `Welcome back, ${user.firstName}!`);
      const redirectTo = req.session.returnTo || '/dashboard';
      delete req.session.returnTo;
      res.redirect(redirectTo);
    });
  })(req, res, next);
});

// GET /auth/register
router.get('/register', ensureGuest, (req, res) => {
  res.render('auth/register', {
    title: 'Register - Space Mission Control',
    pageClass: 'auth-page',
    messages: req.flash(),
    googleOAuthEnabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  });
});

// POST /auth/register
router.post('/register', authRateLimit, registerValidation, async (req, res) => {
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
      return res.render('auth/register', {
        title: 'Register - Space Mission Control',
        pageClass: 'auth-page',
        messages: req.flash(),
        formData: req.body
      });
    }
    
    const { firstName, lastName, email, password } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(400).json({
          success: false,
          message: 'User with this email already exists'
        });
      }
      
      req.flash('error', 'User with this email already exists');
      return res.render('auth/register', {
        title: 'Register - Space Mission Control',
        pageClass: 'auth-page',
        messages: req.flash(),
        formData: req.body
      });
    }
    
    // Create new user
    const newUser = new User({
      firstName,
      lastName,
      email,
      password,
      role: 'passenger' // Default role
    });
    
    await newUser.save();
    
    // Log in the user automatically
    req.logIn(newUser, (err) => {
      if (err) {
        console.error('Auto-login error:', err);
        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
          return res.status(500).json({
            success: false,
            message: 'Registration successful but auto-login failed'
          });
        }
        req.flash('success', 'Registration successful! Please log in.');
        return res.redirect('/auth/login');
      }
      
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        const token = generateJWT(newUser);
        return res.status(201).json({
          success: true,
          message: 'Registration successful',
          token,
          user: {
            id: newUser._id,
            firstName: newUser.firstName,
            lastName: newUser.lastName,
            email: newUser.email,
            role: newUser.role
          }
        });
      }
      
      req.flash('success', `Welcome to Space Mission Control, ${newUser.firstName}!`);
      res.redirect('/dashboard');
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.status(500).json({
        success: false,
        message: 'Server error during registration'
      });
    }
    
    req.flash('error', 'An error occurred during registration');
    res.render('auth/register', {
      title: 'Register - Space Mission Control',
      pageClass: 'auth-page',
      messages: req.flash(),
      formData: req.body
    });
  }
});

// Google OAuth routes (only if Google OAuth is configured)
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  router.get('/google', 
    passport.authenticate('google', { scope: ['profile', 'email'] })
  );

  router.get('/google/callback',
    passport.authenticate('google', { failureRedirect: '/auth/login' }),
    (req, res) => {
      req.flash('success', `Welcome, ${req.user.firstName}!`);
      res.redirect('/dashboard');
    }
  );
} else {
  // Provide fallback routes that redirect to login with message
  router.get('/google', (req, res) => {
    req.flash('error', 'Google OAuth is not configured on this server.');
    res.redirect('/auth/login');
  });

  router.get('/google/callback', (req, res) => {
    req.flash('error', 'Google OAuth is not configured on this server.');
    res.redirect('/auth/login');
  });
}

// POST /auth/logout
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('Logout error:', err);
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(500).json({
          success: false,
          message: 'Error during logout'
        });
      }
    }
    
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
      return res.json({
        success: true,
        message: 'Logout successful'
      });
    }
    
    req.flash('success', 'You have been logged out successfully');
    res.redirect('/');
  });
});

// GET /auth/forgot-password
router.get('/forgot-password', ensureGuest, (req, res) => {
  res.render('auth/forgot-password', {
    title: 'Forgot Password - Space Mission Control',
    pageClass: 'auth-page',
    messages: req.flash()
  });
});

// POST /auth/forgot-password
router.post('/forgot-password', authRateLimit, [
  body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email address')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      req.flash('error', errors.array()[0].msg);
      return res.redirect('/auth/forgot-password');
    }
    
    const { email } = req.body;
    const user = await User.findOne({ email });
    
    if (!user) {
      // Don't reveal if email exists
      req.flash('success', 'If an account with that email exists, a password reset link has been sent.');
      return res.redirect('/auth/forgot-password');
    }
    
    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    
    await user.save();
    
    // TODO: Send email with reset link
    // For now, just log the token
    console.log(`Password reset token for ${email}: ${resetToken}`);
    
    req.flash('success', 'If an account with that email exists, a password reset link has been sent.');
    res.redirect('/auth/forgot-password');
    
  } catch (error) {
    console.error('Forgot password error:', error);
    req.flash('error', 'An error occurred. Please try again.');
    res.redirect('/auth/forgot-password');
  }
});

module.exports = router;
