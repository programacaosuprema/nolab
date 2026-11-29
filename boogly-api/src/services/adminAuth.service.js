
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";

export async function authenticateAdmin({
  email,
  password,
}) {
  const user = await User.findOne({
    email: email.trim().toLowerCase(),
    role: "ADMIN",
    guest: false,
  }).select("+passwordHash");

  if (!user || !user.passwordHash) {
    return null;
  }

  const validPassword = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!validPassword) {
    return null;
  }

  const token = jwt.sign(
    {
      id: user._id.toString(),
      role: "ADMIN",
      authMethod: "admin_password",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "2h",
    }
  );

  return {
    token,
    user: {
      id: user._id,
      nickname: user.nickname,
      email: user.email,
      guest: false,
      role: user.role,
    },
  };
}
