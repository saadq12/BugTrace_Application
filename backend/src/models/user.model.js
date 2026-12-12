import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false, 
    },
    avatar: {
      type: String,
      default: "https://abs.twimg.com/sticky/default_profile_images/default_profile_400x400.png",
    },
   isActive: {
  type: Boolean,
  default: true,
},
passwordChangedAt: {
  type: Date,
  default: null,
},
  },
  {
    // Automatically adds and updates `createdAt` and `updatedAt` fields
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);
export default User;
