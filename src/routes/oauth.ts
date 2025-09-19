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
  (req: Request, res: Response, next: any) => {
    console.log('🔍 Google OAuth Callback - Starting authentication');
    console.log('Query params:', req.query);
    console.log('Authorization code:', req.query.code ? 'Present' : 'Missing');
    console.log('State parameter:', req.query.state ? 'Present' : 'Missing');
    
    passport.authenticate('google', { 
      failureRedirect: `${env.oauthErrorRedirect}?error=token_exchange_failed&error_description=Google authentication failed`,
      failureMessage: true
    })(req, res, (err: any) => {
      if (err) {
        console.error('❌ Passport authentication error:', err);
        console.error('Error type:', err.constructor.name);
        console.error('Error message:', err.message);
        console.error('Error stack:', err.stack);
        
        // Check for specific OAuth errors
        if (err.message && err.message.includes('invalid_grant')) {
          return res.redirect(`${env.oauthErrorRedirect}?error=invalid_grant&error_description=Authorization code is invalid or expired`);
        } else if (err.message && err.message.includes('invalid_client')) {
          return res.redirect(`${env.oauthErrorRedirect}?error=invalid_client&error_description=Invalid client credentials`);
        } else if (err.message && err.message.includes('redirect_uri_mismatch')) {
          return res.redirect(`${env.oauthErrorRedirect}?error=redirect_uri_mismatch&error_description=Redirect URI does not match`);
        }
        
        return res.redirect(`${env.oauthErrorRedirect}?error=server_error&error_description=${encodeURIComponent(err.message)}`);
      }
      
      if (!req.user) {
        console.error('❌ No user in request after authentication');
        return res.redirect(`${env.oauthErrorRedirect}?error=authentication_failed&error_description=No user data received`);
      }
      
      next();
    });
  },
  async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      console.log('✅ Google OAuth Callback - User authenticated:', {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName
      });
      
      if (!user) {
        console.error('❌ No user data in callback handler');
        return res.redirect(`${env.oauthErrorRedirect}?error=authentication_failed&error_description=No user data received`);
      }

      // Generate JWT token
      console.log('🔍 Generating JWT token for user:', user.id);
      const token = JWTService.generateToken({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        orgId: 'default',
        role: 'user'
      });
      console.log('✅ JWT token generated successfully');

      // Set JWT cookie
      console.log('🔍 Setting JWT cookie');
      res.cookie(env.jwtCookieName, token, {
        httpOnly: true,
        secure: env.nodeEnv === 'production',
        sameSite: 'lax',
        domain: env.cookieDomain, // Enable cross-subdomain cookie sharing
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });
      console.log('✅ JWT cookie set successfully');

      // Check if user needs onboarding
      console.log('🔍 Checking onboarding status for user:', user.id);
      const db = require('../lib/database').default;
      const onboardingResult = await db.query(`
        SELECT onboarding_completed 
        FROM app.users 
        WHERE id = $1
      `, [user.id]);

      const needsOnboarding = !onboardingResult.rows[0]?.onboarding_completed;
      console.log('Onboarding status:', needsOnboarding ? 'needed' : 'completed');
      
      if (needsOnboarding) {
        console.log('🔍 Redirecting to onboarding:', env.oauthOnboardingRedirect);
        return res.redirect(env.oauthOnboardingRedirect);
      }

      console.log('🔍 Redirecting to success page:', env.oauthSuccessRedirect);
      return res.redirect(env.oauthSuccessRedirect);
    } catch (error: unknown) {
      console.error('❌ Google OAuth callback error:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        name: error instanceof Error ? error.name : 'Unknown'
      });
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
        domain: env.cookieDomain, // Enable cross-subdomain cookie sharing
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
    } catch (error: unknown) {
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

