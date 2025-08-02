const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware to ensure user is authenticated
const ensureAuthenticated = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  
  // Check for JWT token in headers
  const token = req.headers.authorization?.split(' ')[1];
  
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      return next();
    } catch (error) {
      // Invalid token
    }
  }
  
  if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required' 
    });
  }
  
  req.flash('error', 'Please log in to access this page');
  res.redirect('/auth/login');
};

// Middleware to ensure user is NOT authenticated (for login/register pages)
const ensureGuest = (req, res, next) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  next();
};

// Middleware to check user role
const requireRole = (roles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ 
          success: false, 
          message: 'Authentication required' 
        });
      }
      
      // If roles is a string, convert to array
      const allowedRoles = Array.isArray(roles) ? roles : [roles];
      
      // Check if user has any of the required roles
      if (!allowedRoles.includes(req.user.role)) {
        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
          return res.status(403).json({ 
            success: false, 
            message: 'Insufficient permissions' 
          });
        }
        
        return res.status(403).render('error', {
          title: 'Access Denied',
          error: {
            status: 403,
            message: 'You do not have permission to access this resource.'
          }
        });
      }
      
      next();
    } catch (error) {
      console.error('Role check error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Server error during authorization' 
      });
    }
  };
};

// Middleware to check if user has specific permission
const requirePermission = (requiredRole) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ 
          success: false, 
          message: 'Authentication required' 
        });
      }
      
      // Get full user data
      const user = await User.findById(req.user._id || req.user.id);
      
      if (!user || !user.hasPermission(requiredRole)) {
        if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
          return res.status(403).json({ 
            success: false, 
            message: 'Insufficient permissions' 
          });
        }
        
        return res.status(403).render('error', {
          title: 'Access Denied',
          error: {
            status: 403,
            message: 'You do not have permission to access this resource.'
          }
        });
      }
      
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Server error during authorization' 
      });
    }
  };
};

// Middleware to check if user account is active
const ensureActive = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }
    
    const user = await User.findById(req.user._id || req.user.id);
    
    if (!user || !user.isActive) {
      // Log out the user
      req.logout((err) => {
        if (err) console.error('Logout error:', err);
      });
      
      if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(403).json({ 
          success: false, 
          message: 'Account is deactivated' 
        });
      }
      
      req.flash('error', 'Your account has been deactivated. Please contact support.');
      return res.redirect('/auth/login');
    }
    
    next();
  } catch (error) {
    console.error('Active check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during account verification' 
    });
  }
};

// Middleware to generate JWT token
const generateJWT = (user) => {
  const payload = {
    id: user._id,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName
  };
  
  return jwt.sign(payload, process.env.JWT_SECRET, { 
    expiresIn: '24h' 
  });
};

// Middleware to rate limit requests
const rateLimit = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
  const requests = new Map();
  
  return (req, res, next) => {
    const key = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowStart = now - windowMs;
    
    // Get or create request log for this IP
    if (!requests.has(key)) {
      requests.set(key, []);
    }
    
    const requestLog = requests.get(key);
    
    // Remove old requests outside the window
    const recentRequests = requestLog.filter(time => time > windowStart);
    
    // Check if limit exceeded
    if (recentRequests.length >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.',
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }
    
    // Add current request
    recentRequests.push(now);
    requests.set(key, recentRequests);
    
    next();
  };
};

module.exports = {
  ensureAuthenticated,
  ensureGuest,
  requireRole,
  requirePermission,
  ensureActive,
  generateJWT,
  rateLimit
};
