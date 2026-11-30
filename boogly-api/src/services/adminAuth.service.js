import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";

export async function authenticateAdmin({
  email,
  password,
}) {
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return null;
  }

  const login = email.trim().toLowerCase();
  const isEmail = login.includes("@");

  // Protege contra caracteres especiais em expressões regulares
  const safeLogin = login.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  // Identifica o tipo de login
  const filter = isEmail
    ? { email: login }
    : {
        nickname: {
          $regex: `^${safeLogin}$`,
          $options: "i",
        },
      };

  // Busca exclusivamente administradores
  const user = await User.findOne({
    ...filter,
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