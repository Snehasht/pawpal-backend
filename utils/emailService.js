import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Create reusable transporter object using SMTP transport
const createTransporter = () => {
  // For development, you can use Gmail or other SMTP services
  // For production, use a service like SendGrid, Mailgun, or AWS SES
  
  // Gmail configuration (for testing - requires app password)
  if (process.env.EMAIL_SERVICE === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD, // Use App Password for Gmail
      },
    });
  }
  
  // Generic SMTP configuration
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
};

// Send verification email
export const sendVerificationEmail = async (email, verificationToken, userName) => {
  try {
    const transporter = createTransporter();
    
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5174';
    const verificationUrl = `${frontendUrl}/verify-email?token=${verificationToken}`;
    
    const mailOptions = {
      from: `"PawPal" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Email - PawPal',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
          <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h1 style="color: #60A5FA; text-align: center; margin-bottom: 30px;">Welcome to PawPal! 🐾</h1>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.6;">
              Hi ${userName || 'there'},
            </p>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.6;">
              Thank you for signing up! Please verify your email address to complete your registration and start booking appointments with your new furry friends.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationUrl}" 
                 style="display: inline-block; background-color: #60A5FA; color: white; padding: 14px 28px; text-decoration: none; border-radius: 25px; font-weight: 600; font-size: 16px;">
                Verify Email Address
              </a>
            </div>
            
            <p style="color: #6B7280; font-size: 14px; line-height: 1.6;">
              Or copy and paste this link into your browser:
            </p>
            <p style="color: #60A5FA; font-size: 12px; word-break: break-all; background-color: #F3F4F6; padding: 10px; border-radius: 5px;">
              ${verificationUrl}
            </p>
            
            <p style="color: #6B7280; font-size: 14px; line-height: 1.6; margin-top: 30px;">
              This link will expire in 24 hours. If you didn't create an account, please ignore this email.
            </p>
            
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 30px 0;">
            
            <p style="color: #9CA3AF; font-size: 12px; text-align: center; margin: 0;">
              © ${new Date().getFullYear()} PawPal. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
        Welcome to PawPal!
        
        Hi ${userName || 'there'},
        
        Thank you for signing up! Please verify your email address by clicking the link below:
        
        ${verificationUrl}
        
        This link will expire in 24 hours. If you didn't create an account, please ignore this email.
        
        © ${new Date().getFullYear()} PawPal. All rights reserved.
      `,
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Verification email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending verification email:', error);
    throw error;
  }
};

// Send OTP verification email
export const sendOTPEmail = async (email, otp, userName) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"PawPal" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Email - PawPal OTP',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
          <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h1 style="color: #60A5FA; text-align: center; margin-bottom: 30px;">Email Verification 🐾</h1>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.6;">
              Hi ${userName || 'there'},
            </p>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.6;">
              Thank you for signing up! Please use the OTP below to verify your email address:
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <div style="background-color: #F3F4F6; border: 2px dashed #60A5FA; border-radius: 10px; padding: 20px; display: inline-block;">
                <p style="color: #6B7280; font-size: 14px; margin: 0 0 10px 0;">Your OTP Code</p>
                <p style="color: #60A5FA; font-size: 36px; font-weight: bold; letter-spacing: 8px; margin: 0; font-family: 'Courier New', monospace;">
                  ${otp}
                </p>
              </div>
            </div>
            
            <p style="color: #6B7280; font-size: 14px; line-height: 1.6; margin-top: 30px;">
              This OTP will expire in 10 minutes. If you didn't create an account, please ignore this email.
            </p>
            
            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 30px 0;">
            
            <p style="color: #9CA3AF; font-size: 12px; text-align: center; margin: 0;">
              © ${new Date().getFullYear()} PawPal. All rights reserved.
            </p>
          </div>
        </div>
      `,
      text: `
        Email Verification - PawPal
        
        Hi ${userName || 'there'},
        
        Thank you for signing up! Please use the OTP below to verify your email address:
        
        OTP: ${otp}
        
        This OTP will expire in 10 minutes. If you didn't create an account, please ignore this email.
        
        © ${new Date().getFullYear()} PawPal. All rights reserved.
      `,
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('OTP email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw error;
  }
};

// Send password reset email (for future use)
export const sendPasswordResetEmail = async (email, resetToken, userName) => {
  try {
    const transporter = createTransporter();
    
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5174';
    const resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`;
    
    const mailOptions = {
      from: `"PawPal" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Reset Your Password - PawPal',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #60A5FA;">Reset Your Password</h1>
          <p>Hi ${userName || 'there'},</p>
          <p>Click the link below to reset your password:</p>
          <a href="${resetUrl}" style="background-color: #60A5FA; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Reset Password</a>
          <p>This link will expire in 1 hour.</p>
        </div>
      `,
    };
    
    await transporter.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw error;
  }
};

