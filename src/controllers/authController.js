import express from "express";
import User from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import protect from '../middleware/authMiddleware.js';
import Token from '../models/Token.js';

async function registerUser(req, res) {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Please provide all required fields" });
  }

  const exitUser = await User.findOne({ email });

  if (exitUser) {
    return res.status(400).json({ message: "User already exists" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = new User({
    name,
    email,
    password: hashedPassword,
  });

  await user.save();

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

  res.status(201).json({ message: "User Register Successsfully", token });
}

async function loginUser(req, res) {
const {email, password} = req.body;

if (!email || !password) {
  return res.status(400).json({ message: "Please provide all required fields" });
}

 const exitUser = await User.findOne({ email }).select("+password");
 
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
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "Please provide all required fields" });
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
    console.error(error);
    res.status(500).json({ message: "Server error" ,error: error.message});
  }
}


export const authController = {
  registerUser,
  loginUser,
  getMe,
  logoutUser,
  changePassword
};
