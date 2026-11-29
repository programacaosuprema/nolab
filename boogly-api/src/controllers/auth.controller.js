import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { authenticateAdmin } from "../services/adminAuth.service.js";

export const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        error: "Informe o e-mail e a senha.",
      });
    }

    const result = await authenticateAdmin({
      email,
      password,
    });

    if (!result) {
      return res.status(401).json({
        error: "Credenciais inválidas.",
      });
    }

    setCookie(res, result.token);

    return res.json({
      message: "Administrador autenticado.",
      user: result.user,
    });
  } catch (err) {
    console.error("[ADMIN AUTH]", err);

    return res.status(500).json({
      error: "Erro interno de autenticação.",
    });
  }
};

function setCookie(res, token, duration = 2 * 3600 * 1000) {
  res.cookie("access_token", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    maxAge: duration,
    path: "/",
  });
}

const isValidInstitutionalEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email)) return false;

  const domain = email.toLowerCase().split("@")[1];

  return ["acad.ifma.edu.br", "ifma.edu.br"].includes(domain);
};

export const authenticate = async (req, res) => {
  try {
    const { email: identifier } = req.body;

    if (!identifier || typeof identifier !== "string") {
      return res.status(400).json({
        error: "Informe seu e-mail institucional ou nickname.",
      });
    }

    const login = identifier.trim().toLowerCase();
    const isEmail = login.includes("@");

    if (isEmail && !isValidInstitutionalEmail(login)) {
      return res.status(400).json({
        error:
          "Utilize seu e-mail institucional @acad.ifma.edu.br ou @ifma.edu.br.",
      });
    }

    // Evita interpretar o nickname como expressão regular
    const safeLogin = login.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    let user = isEmail
      ? await User.findOne({ email: login })
      : await User.findOne({
          nickname: {
            $regex: `^${safeLogin}$`,
            $options: "i",
          },
        });

    // Bloqueia login simplificado do administrador
    if (user?.role === "ADMIN") {
      return res.status(403).json({
        error: "Utilize o login administrativo.",
      });
    }

    // Cadastro automático dos alunos
    if (!user) {
      if (!isEmail) {
        return res.status(404).json({
          error: "Nickname não encontrado.",
        });
      }

      user = await User.create({
        email: login,
        nickname: generateNick(),
        role: "REGULAR_USER",
      });
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: "REGULAR_USER",
        authMethod: "regular",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "2h",
      },
    );

    setCookie(res, token);

    return res.json({
      user: {
        id: user._id,
        nickname: user.nickname,
        email: user.email,
        guest: user.guest,
        role: "REGULAR_USER",
      },
    });
  } catch (err) {
    console.error("[AUTH]", err);

    return res.status(500).json({
      error: "Erro interno de autenticação.",
    });
  }
};

export const getUsers = async (req, res) => {
  const users = await User.find()
    .select("nickname email role guest onboardingDone createdAt");

  return res.json(users);
};

//  GERADOR DE NICK
function generateNick() {
  const roles = ["Convidado", "Player", "Coder"];
  const themes = ["Stack", "Queue", "List", "Node", "Tree"];
  const num = Math.floor(Math.random() * 999);

  return `${roles[Math.floor(Math.random() * roles.length)]}_${themes[Math.floor(Math.random() * themes.length)]}_${num}`;
}

export const loginGuest = async (req, res) => {
  try {
    const nickname = `Visitante_${Date.now().toString().slice(-6)}`;

    const user = await User.create({
      email: `guest_${Date.now()}@guest.com`,
      nickname,
      guest: true,
    });

    const token = jwt.sign(
      { id: user._id, guest: true },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );

    setCookie(res, token);

    return res.json({
      user: {
        id: user._id,
        nickname: user.nickname,
        guest: true,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: "Erro interno" });
  }
};

export const logout = (req, res) => {
  res.clearCookie("access_token", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
  });

  return res.json({
    message: "Logout OK",
  });
};