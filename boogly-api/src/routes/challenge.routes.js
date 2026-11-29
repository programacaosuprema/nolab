import express from "express";

import * as controller from "../controllers/challenge.controller.js";

import { optionalAuth, requireAuth } from "../middleware/auth.js";

import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// Criar desafio
router.post("/", requireAuth, requireRole("ADMIN"), controller.create);

// Listar desafios
router.get("/", optionalAuth, controller.getAll);

// Consultar desafio
router.get("/:id", optionalAuth, controller.getChallenge);

//router.patch("/:id", requireAuth, requireRole("ADMIN"), controller.updateChallenge);

// EXCLUIR DESAFIO
//router.delete("/:id", requireAuth, requireRole("ADMIN"),controller.deleteChallenge);

export default router;
