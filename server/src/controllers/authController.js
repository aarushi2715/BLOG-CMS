import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import RefreshSession from '../models/RefreshSession.js';

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} from '../utils/generateTokens.js';

import {
  setRefreshCookie,
  clearRefreshCookie,
} from '../utils/refreshCookie.js';

const getSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
});


//cookie will come from req in refreshaccess token or logout fucntion cuz this is just a helper fucntion
const getRefreshCookieParts = (cookie) => {
  if (!cookie) return null;

  const separator = cookie.indexOf('.');
  if (separator === -1) return null;

  return {
    sessionId: cookie.slice(0, separator),
    secret: cookie.slice(separator + 1),
  };
};

// POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      return res.status(400).json({
        message: 'Email and password are required',
      });
    }
//getting passwrod here 
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }

    // Create access token
    const accessToken = generateAccessToken(user);

    // Create a refresh session
    const refreshSecret = generateRefreshToken();

    const days = Number(
      process.env.REFRESH_TOKEN_EXPIRES_DAYS || 7
    );

    const expiresAt = new Date(
      Date.now() + days * 24 * 60 * 60 * 1000
    );
   //create a RefreshSession document in mongodb  with the new expiresAt date 
    const session = await RefreshSession.create({
      user: user._id,
      tokenHash: hashRefreshToken(refreshSecret),
      expiresAt,
    });

    // Cookie format: sessionId.secret
    const refreshToken = `${session._id}.${refreshSecret}`;

    //this will send bakc the refresh token in httpomly
    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      message: 'Login successful',
      accessToken,
      user: getSafeUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({

      message: 'Server error during login',
    });
  }
};

// POST /api/auth/refresh
export const refreshAccessToken = async (req, res) => {
  try {
    const parts = getRefreshCookieParts(req.cookies?.refreshToken);
    //extracting refresh token from cookie

    if (!parts) {
      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'Refresh token missing or invalid',
      });
    }

    const { sessionId, secret } = parts;

    if (!/^[a-f\d]{24}$/i.test(sessionId) || !secret) {
      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'Invalid refresh token',
      });
    }

    const session = await RefreshSession.findById(sessionId);

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'Session expired or revoked',
      });
    }

    const incomingHash = hashRefreshToken(secret);

    if (incomingHash !== session.tokenHash) {
      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'Invalid refresh token',
      });
    }

    const user = await User.findById(session.user);
//If the user linked to that session no longer exists in MongoDB (e.g., their account was deleted), this marks the session as permanently revoked and saves that change to the database.
    if (!user) {
      session.revokedAt = new Date();
      await session.save();

      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'User no longer exists',
      });
    }

    // Generate a new refresh secret.
    const newSecret = generateRefreshToken();
    const newHash = hashRefreshToken(newSecret);

    // Atomically replace the old hash.
    // This prevents two requests from successfully rotating
    // the same token at the same time.
    const updatedSession = await RefreshSession.findOneAndUpdate(
      {
        _id: session._id,
        tokenHash: incomingHash,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          tokenHash: newHash,
        },
      },
      {
        new: true,
      }
    );

    if (!updatedSession) {
      clearRefreshCookie(res);

      return res.status(401).json({
        message: 'Refresh token has already been used or expired',
      });
    }

    const newRefreshToken = `${session._id}.${newSecret}`;
//give  user browser the refresh cookie
    setRefreshCookie(res, newRefreshToken);

    const accessToken = generateAccessToken(user);

    return res.status(200).json({
      message: 'Token refreshed successfully',
      accessToken,
      user: getSafeUser(user),
    });
  } catch (error) {
    console.error('Refresh error:', error);

    clearRefreshCookie(res);

    return res.status(500).json({
      message: 'Server error while refreshing token',
    });
  }
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  try {
    const parts = getRefreshCookieParts(req.cookies?.refreshToken);

    if (parts && /^[a-f\d]{24}$/i.test(parts.sessionId)) {
      const session = await RefreshSession.findById(parts.sessionId);

      if (
        session &&
        !session.revokedAt &&
        session.tokenHash === hashRefreshToken(parts.secret)
      ) {
        session.revokedAt = new Date();
        await session.save();
      }
    }

    clearRefreshCookie(res);

    return res.status(200).json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error);

    clearRefreshCookie(res);

    return res.status(500).json({
      message: 'Server error during logout',
    });
  }
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
      });
    }

    return res.status(200).json({
      user: getSafeUser(user),
      message: 'current admin'
    });
  } catch (error) {
    console.error('Get current user error:', error);

    return res.status(500).json({
      message: 'Server error',
    });
  }
};