import { Router, Request, Response } from 'express';
import passport from '../strategies/passport';
import { JWTService } from '../lib/jwt';
import { env } from '../config/env';

const router = Router();

// Google OAuth Routes
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email']
}));

router.get('/google/callback', 
  passport.authenticate('google', { failureRedirect: env.oauthErrorRedirect }),
  async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      
      if (!user) {
        return res.redirect(`${env.oauthErrorRedirect}?error=authentication_failed`);
      }

      // Generate JWT token
      const token = JWTService.generateToken({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        orgId: 'default',
        role: 'user'
      });

      // Set JWT cookie
      res.cookie(env.jwtCookieName, token, {
        httpOnly: true,
        secure: env.nodeEnv === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      // Check if user needs onboarding
      const db = require('../lib/database').default;
      const onboardingResult = await db.query(`
        SELECT onboarding_completed 
        FROM app.users 
        WHERE id = $1
      `, [user.id]);

      const needsOnboarding = !onboardingResult.rows[0]?.onboarding_completed;
      
      if (needsOnboarding) {
        return res.redirect(env.oauthOnboardingRedirect);
      }

      return res.redirect(env.oauthSuccessRedirect);
    } catch (error) {
      console.error('Google OAuth callback error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown server error';
      return res.redirect(`${env.oauthErrorRedirect}?error=server_error&error_description=${encodeURIComponent(errorMessage)}`);
    }
  }
);

// Apple OAuth Routes
router.get('/apple', passport.authenticate('apple', {
  scope: ['name', 'email']
}));

router.post('/apple/callback', 
  passport.authenticate('apple', { failureRedirect: env.oauthErrorRedirect }),
  async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      
      if (!user) {
        return res.redirect(`${env.oauthErrorRedirect}?error=authentication_failed`);
      }

      // Generate JWT token
      const token = JWTService.generateToken({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        orgId: 'default',
        role: 'user'
      });

      // Set JWT cookie
      res.cookie(env.jwtCookieName, token, {
        httpOnly: true,
        secure: env.nodeEnv === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      // Check if user needs onboarding
      const db = require('../lib/database').default;
      const onboardingResult = await db.query(`
        SELECT onboarding_completed 
        FROM app.users 
        WHERE id = $1
      `, [user.id]);

      const needsOnboarding = !onboardingResult.rows[0]?.onboarding_completed;
      
      if (needsOnboarding) {
        return res.redirect(env.oauthOnboardingRedirect);
      }

      return res.redirect(env.oauthSuccessRedirect);
    } catch (error) {
      console.error('Apple OAuth callback error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown server error';
      return res.redirect(`${env.oauthErrorRedirect}?error=server_error&error_description=${encodeURIComponent(errorMessage)}`);
    }
  }
);

// OAuth Status Route
router.get('/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    providers: {
      google: {
        enabled: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
        authUrl: '/auth/oauth/google'
      },
      apple: {
        enabled: !!process.env.APPLE_CLIENT_ID && !!process.env.APPLE_TEAM_ID && !!process.env.APPLE_KEY_ID,
        authUrl: '/auth/oauth/apple'
      }
    }
  });
});

export default router;

