import express from "express";
import User from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import protect from '../middleware/authMiddleware.js';
import Token from '../models/Token.js';

async function registerUser(req, res) {
  const { name, email, password } = req.body || {};

  if (name === undefined || email === undefined || password === undefined) {
    return res
      .status(400)
      .json({ message: "Please provide all required fields" });
  }

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string"
  ) {
    return res.status(400).json({
      message: "Name, email and password must be strings",
    });
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedName || !normalizedEmail || !password.trim()) {
    return res.status(400).json({
      message: "Name, email and password cannot be empty",
    });
  }

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    return res.status(400).json({
      message: "Name must be between 2 and 100 characters",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: "Invalid email address" });
  }

  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    return res.status(400).json({
      message: "Password must be between 8 and 128 characters",
    });
  }

  const exitUser = await User.findOne({ email: normalizedEmail });

  if (exitUser) {
    return res.status(400).json({ message: "User already exists" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = new User({
    name: normalizedName,
    email: normalizedEmail,
    password: hashedPassword,
  });

  await user.save();

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  res.status(201).json({ message: "User Register Successsfully", token });
}

async function loginUser(req, res) {
const {email, password} = req.body || {};

if (email === undefined || password === undefined) {
  return res.status(400).json({ message: "Please provide all required fields" });
}

if (typeof email !== "string" || typeof password !== "string") {
  return res.status(400).json({
    message: "Email and password must be strings",
  });
}

 const normalizedEmail = email.trim().toLowerCase();

 if (!normalizedEmail || !password.trim()) {
   return res.status(400).json({
     message: "Email and password cannot be empty",
   });
 }

 if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
   return res.status(400).json({ message: "Invalid email address" });
 }

 const exitUser = await User.findOne({ email: normalizedEmail }).select("+password");
 
 if(!exitUser) {
  return res.status(400).json({ message: "User not found" });
 }

 const isMatch = await bcrypt.compare(password, exitUser.password);

 if(!isMatch) {
  return res.status(400).json({ message: "Invalid credentials" });
 }

 const token = jwt.sign({ id: exitUser._id }, process.env.JWT_SECRET, {
  expiresIn: "1h",
 });

 res.status(200).json({ message: "User Login Successsfully", token });

}

async function getMe(req, res) {
  const user = req.user;

  res.status(200).json({
    success: true,
    data: {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }
  });
}   


const logoutUser = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    const decoded = jwt.decode(token);

    if (!decoded || !decoded.exp) {
      return res.status(400).json({
        message: "Invalid token"
      });
    }

    await Token.create({
      token,
      expiresAt: new Date(decoded.exp * 1000)
    });

    return res.status(200).json({
      message: "User logged out successfully"
    });

  } catch (error) {
    return res.status(500).json({
      message: "Logout failed"
    });
  }
};

async function changePassword(req, res) {

  try {
  const { currentPassword, newPassword } = req.body || {};

  if (currentPassword === undefined || newPassword === undefined) {
    return res.status(400).json({ message: "Please provide all required fields" });
  }

  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({
      message: "Current password and new password must be strings",
    });
  }

  if (!currentPassword.trim() || !newPassword.trim()) {
    return res.status(400).json({
      message: "Current password and new password cannot be empty",
    });
  }

  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({
      message: "Password must be between 8 and 128 characters",
    });
  }

  const user = await User.findById(req.user._id).select("+password");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);

  if (!isMatch) {
    return res.status(400).json({ message: "Current password is incorrect" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  user.password = hashedPassword;
user.passwordChangedAt = new Date();
await user.save();

  res.status(200).json({ message: "Password changed successfully" });}
  catch (error) {
    console.error({
      operation: "changePassword",
      name: error.name,
      code: error.code,
      statusCode: error.statusCode || error.status,
    });
    res.status(500).json({ message: "Server error" });
  }
}


export const authController = {
  registerUser,
  loginUser,
  getMe,
  logoutUser,
  changePassword
};
