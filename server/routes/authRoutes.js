import express from 'express';
import { authenticateUser } from '../middleware/authMiddleware.js';
import { registerUser, verifyEmail, loginUser, getMe, logoutUser } from '../controllers/authController.js';
import passport from '../config/passport.js';
import { googleLoginCallback } from '../controllers/googleAuthController.js';


const router = express.Router();

router.post('/register', registerUser);
router.get('/verify-email', verifyEmail);
router.post('/login', loginUser);
router.get('/me', authenticateUser, getMe);
router.post('/logout', authenticateUser, logoutUser);

// Google OAuth routes

router.get('/google', passport.authenticate('google', {
    scope: ['profile', 'email'],
}));

// router.get('/google/callback', passport.authenticate('google', {
//     failureRedirect: `${process.env.CLIENT_URL}/?error=Google authentication failed`,
//     session: false,
// }), googleLoginCallback
// )
router.get(
  "/google/callback",
  (req, res, next) => {
    passport.authenticate(
      "google",
      { session: false },
      (err, user, info) => {
        if (err) {
          console.error("[Google OAuth] Passport error:", err);
          return res.redirect(
            `${process.env.CLIENT_URL}/?error=Google authentication failed`
          );
        }

        if (!user) {
          console.error("[Google OAuth] Authentication rejected:", info?.message);
          return res.redirect(
            `${process.env.CLIENT_URL}/?error=Google authentication failed`
          );
        }

        req.user = user;
        return next();
      }
    )(req, res, next);
  },
  googleLoginCallback
);

export default router;