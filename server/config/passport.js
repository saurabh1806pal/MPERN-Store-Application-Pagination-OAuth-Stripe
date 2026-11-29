
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { prisma } from "./prisma.js";

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      state: true,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        console.log("[Google OAuth] Profile received");

        const googleId = profile.id;
        const email = profile.emails?.[0]?.value?.toLowerCase();
        const name = profile.displayName?.trim() || "Google User";
        const emailVerified = profile._json?.email_verified === true;

        console.log("[Google OAuth] Google ID received:", Boolean(googleId));
        console.log("[Google OAuth] Email received:", Boolean(email));
        console.log("[Google OAuth] Email verified:", emailVerified);

        if (!email || !emailVerified) {
          console.log("[Google OAuth] Missing or unverified email");
          return done(null, false, {
            message: "A verified Google email address is required.",
          });
        }

        // Step 1: Find an existing Google-linked account.
        console.log("[Google OAuth] Looking up Google ID...");

        let user = await prisma.user.findUnique({
          where: { googleId },
        });

        if (user) {
          console.log("[Google OAuth] Existing Google user found");
          console.log("[Google OAuth] User authenticated successfully");
          return done(null, user);
        }

        // Step 2: Check whether the email already exists.
        console.log("[Google OAuth] Checking existing email...");

        const existingUser = await prisma.user.findUnique({
          where: { email },
        });

        if (existingUser) {
          console.log("[Google OAuth] Email already belongs to an account");

          return done(null, false, {
            message:
              "An account with this email already exists. Sign in using your existing method first.",
          });
        }

        // Step 3: Create a new Google user.
        console.log("[Google OAuth] Creating new Google user...");

        user = await prisma.user.create({
          data: {
            name,
            email,
            googleId,
            emailVerified: true,
            passwordHash: null,
          },
        });

        console.log("[Google OAuth] New user created successfully");
        console.log("[Google OAuth] User authenticated successfully");

        return done(null, user);
      } catch (error) {
        console.error("[Google OAuth] Strategy error:", error);
        return done(error);
      }
    }
  )
);

export default passport;
