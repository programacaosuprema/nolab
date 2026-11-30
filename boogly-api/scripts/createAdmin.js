import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dns from "node:dns";
import { User } from "../src/models/user.model.js";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const isAdmin = user?.role === 'ADMIN';

async function authenticateAdmin(email, password) {
  const response = await fetch(
    `${domainUrl}/auth/admin/login`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || 'Erro ao autenticar administrador.'
    );
  }

  setUser(data.user);

  return data.user;
}

async function createAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

    const password = process.env.ADMIN_PASSWORD;

    const nickname = process.env.ADMIN_NICKNAME || "Administrador";
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI não configurada.");
    }

    if (!email || !password) {
      throw new Error("Configure ADMIN_EMAIL e ADMIN_PASSWORD.");
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      throw new Error(
        "A senha deve ter pelo menos 12 caracteres e no máximo 72 bytes.",
      );
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB conectado.");

    const existingUser = await User.findOne({
      email,
    });

    if (existingUser) {
      throw new Error("Já existe um usuário com esse e-mail.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await User.create({
      nickname,
      email,
      passwordHash,
      role: "ADMIN",
      guest: false,
      onboardingDone: true,
    });

    console.log("Administrador criado com sucesso!");
    console.log("ID:", admin._id.toString());
    console.log("Email:", admin.email);
    console.log("Role:", admin.role);
  } catch (error) {
    console.error("Erro ao criar administrador:", error.message);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
