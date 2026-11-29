import express from "express";
import rateLimit from "express-rate-limit";

import {
  authenticate,
  loginAdmin,
  getUsers,
  loginGuest,
  logout,
} from "../controllers/auth.controller.js";

import { requireAuth } from "../middleware/auth.js";

import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: "Muitas tentativas. Tente novamente em 15 minutos.",
  },
});

// Login comum
router.post("/", authenticate);

// Login administrativo
router.post("/admin/login", adminLoginLimiter, loginAdmin);

// Login visitante
router.post("/guest", loginGuest);

// Logout
router.post("/logout", logout);

// Listagem exclusiva do administrador
router.get("/users", requireAuth, requireRole("ADMIN"), getUsers);

export default router;
