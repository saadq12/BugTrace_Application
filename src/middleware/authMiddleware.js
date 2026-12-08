
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import Token from "../models/Token.js";

const protect = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Not authorized, no token"
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check whether token was revoked during logout
    const isBlacklisted = await Token.findOne({ token });

    if (isBlacklisted) {
      return res.status(401).json({
        message: "Token has been revoked"
      });
    }

    // Find authenticated user
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({
        message: "Account is inactive"
      });
    }

    // Reject tokens issued before password change
    if (
      user.passwordChangedAt &&
      decoded.iat * 1000 < user.passwordChangedAt.getTime()
    ) {
      return res.status(401).json({
        message: "Password changed. Please log in again."
      });
    }

    req.user = user;
    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
};
 
export default protect;