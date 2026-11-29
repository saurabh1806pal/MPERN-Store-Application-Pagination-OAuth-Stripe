import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '.././config/prisma.js';
import jwt from 'jsonwebtoken';
import { registerSchema } from '../validators/authValidator.js';
import { createVerificationToken } from '../utils/verificationToken.js'
import { sendVerificationEmail } from '../services/emailService.js';
import { loginSchema } from '../validators/loginValidator.js';

// To register a new user

export const registerUser = async (req, res) => {
    const validation = registerSchema.safeParse(req.body);

    if(!validation.success){
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.flatten().fieldErrors,
        });
    }
    
    const { name, email, password } = validation.data;

    try {
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if(existingUser){
            return res.status(409).json({
                success: false,
                message: "User already exists",
            });
        }

        const { token, tokenHash, expiresAt } = createVerificationToken();
        const passwordHash = await bcrypt.hash(password, 12);

        const user = await prisma.user.create({
            data: {
                name, email, passwordHash, emailVerificationTokenHash: tokenHash, emailVerificationTokenExpiresAt: expiresAt
            },
            select: {
                id: true,
                name: true,
                email: true,
                emailVerified: true,
                createdAt: true,
            },
        });

        try{
            await sendVerificationEmail(user.email, token)
        } catch (error) {
            console.error("Error sending verification email: ", error);
            // Remove the newly created , unverified email if delivery fails
            await prisma.user.delete({where: { id: user.id }});

            return res.status(503).json({
                success: false,
                message: "Failed to send verification email. Please try again later.",
            })
        }

        return res.status(201).json({
            success: true,
            message: "User Created Successfully",
            user,
        })
        
    }catch(error){
        console.error("Error in registerUser: fileName: authController.js", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
        });
    }
};


// Verify the Email 
export const verifyEmail = async (req, res) => {
  const { token } = req.query;

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired verification link",
    });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const user = await prisma.user.findUnique({
    where: {
      emailVerificationTokenHash: tokenHash,
    },
  });

  if (
    !user ||
    !user.emailVerificationTokenExpiresAt ||
    user.emailVerificationTokenExpiresAt <= new Date()
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired verification link",
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      emailVerificationTokenHash: null,
      emailVerificationTokenExpiresAt: null,
    },
  });

  return res.status(200).json({
    success: true,
    message: "Email verified successfully. You can now log in.",
  });
};


// To Login a user

export const loginUser = async (req, res) => {
    const validation = loginSchema.safeParse(req.body);

    if(!validation.success){
      return res.status(400).json({
        success: false,
        message:"Incorrect email or Password"
      })
    }

    const { email, password } = validation.data;

    try{
      const user = await prisma.user.findUnique({
        where: {email}
      });

      if(!user || !user.passwordHash){
        return res.status(401).json({
          success: false,
          message: "Invalid Email or Password"
        })
      }

      const passwordMatches = await bcrypt.compare(password, user.passwordHash);

      // Check if the password Matches
      if(!passwordMatches){
        return res.status(401).json({
          success: false,
          message: "The Password you entered is incorrect. Please try again."
        })
      }

      // If the email is not verified, return an error message
      if(!user.emailVerified){
        return res.status(403).json({
          success: false,
          message: "Your email is not verified. Please check your inbox for the verification email."
        })
      }

      // If the JWT is not configured

      if(!process.env.JWT_SECRET){
        throw new Error("JWT Secret is not Configured Yet..")
      }

      // If the JWT implementation is added, you can generate a token here and send it back to the user for authentication in subsequent requests.
      const token = jwt.sign(
        {userId: user.id},
        process.env.JWT_SECRET,
        {
          expiresIn: "1d", // Token expires in 15 minutes. // a Change has been done here
          issuer: "mpern-store",
          audience: "mpern-store-client"
        }
      );

      res.cookie("accessToken", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production", // Use secure cookies in production
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", // Adjust based on your frontend domain
        maxAge: 24 * 60 * 60 * 1000, // 15 minutes // Change required
        path: "/",
      })

      return res.status(200).json({
        success: true,
        message: "Login Successful",
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        }
      })
    }
    catch(error){
      console.error("Error in loginUser: fileName: authController.js", error);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error"
      })

    }
}

// End point Protected scenarios

export const getMe = async ( req, res ) => {
  try{
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        createdAt: true,
      }
    });

    if(!user){
      return res.status(401).json({
        success: false,
        message: "User not found"
      })
    }

    return res.status(200).json({
      success: true,
      user
    })
  }catch(error){
    console.error("Error in getMe: fileName: authController.js", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    })
  }
}

// Logout User

export const logoutUser = async (req, res) => {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Logout Successful"
  })

}