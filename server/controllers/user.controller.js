import { catchAsyncError } from '../middlewares/catchAsyncError.middleware.js';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { generateJWTToken } from '../utils/jwtToken.js';
import { v2 as cloudinary } from 'cloudinary';

/* 400 Error
Missing required fields (e.g. email, password)
Invalid data format (wrong email, number instead of string)
*/
export const signup = catchAsyncError(async (req, res, next) => {
  const { fullName, email, password } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required feilds: fullname, email, password',
    });
  }
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email',
    });
  }
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'passwoed must be 8 characters',
    });
  }

  const isEmailAlreadyUsed = await User.findOne({ email });

  if (isEmailAlreadyUsed) {
    return res.status(400).json({
      success: false,
      message: 'Email is already register.',
    });
  }
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    fullName,
    email,
    password: hashedPassword,
    avatar: {
      public_id: '',
      url: '',
    },
  });

  generateJWTToken(user, 'User register successfully', 201, res);
});

export const signin = catchAsyncError(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please provide email and password.',
    });
  }
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email',
    });
  }
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({
      success: false,
      message: 'Invalid credentials.',
    });
  }
  const isPasswordMatched = await bcrypt.compare(password, user.password);
  if (!isPasswordMatched) {
    return res.status(400).json({
      success: false,
      message: 'Invalid credentials.',
    });
  }
  generateJWTToken(user, 'User logged in successfully', 200, res);
});

export const signout = catchAsyncError(async (req, res, next) => {
  return res
    .status(200)
    .cookie('token', '', {
      httpOnl: true,
      maxAge: 0,
      sameSite: 'strict',
      secure: process.env.NODE_ENV !== 'development' ? true : false,
    })
    .json({
      success: true,
      message: 'User logged out successfully.',
    });
});

export const getUser = catchAsyncError(async (req, res, next) => {
  const user = req.user;
  res.status(200).json({
    success: true,
    user,
  });
});
export const updateProfile = catchAsyncError(async (req, res, next) => {
  const { fullName, email } = req.body;
  if (fullName?.trim().length === 0 || email?.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Fullname and email cant be empty.',
    });
  }

  const avatar = req?.files?.avatar;
  let cloudinaryResponse = {};

  if (avatar) {
    try {
      const oldAvatarPublishedId = req.user?.avatar?.public_id;
      if (oldAvatarPublishedId && oldAvatarPublishedId.length > 0) {
        await cloudinary.uploader.destroy(oldAvatarPublishedId);
      }
      cloudinaryResponse = await cloudinary.uploader.upload(
        avatar.tempFilePath,
        {
          folder: 'CHAT_APP_AVATARS',
          transformation: [
            { width: 300, height: 300, crop: 'limit' },
            { quility: 'auto' },
            { fetch_format: 'auto' },
          ],
        }
      );
    } catch (err) {
      console.error(`Cloudnary upload error: `, err);
      return res.status(500).json({
        success: false,
        message: 'Failed to upload avatar. Please try again later.',
      });
    }
  }

  let data = { fullName, email };

  if (
    avatar &&
    cloudinaryResponse?.public_id &&
    cloudinaryResponse?.secure_url
  ) {
    data.avatar = {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    };
  }

  let user = await User.findByIdAndUpdate(req.user._id, data, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user,
  });
});
