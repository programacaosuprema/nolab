import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../models/user.model.js";
import { setOnboardingDone } from "../controllers/user.controller.js";

const router = express.Router();

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "nickname email onboardingDone guest createdAt role",
    );

    if (!user) {
      return res.status(404).json({
        error: "Usuário não encontrado",
      });
    }

    const role = user.role === "ADMIN" && req.authMethod === "admin_password" ? "ADMIN" : "REGULAR_USER";

    return res.json({
      ...user.toObject(),
      role,
    });
  } catch (err) {
    return res.status(500).json({
      error: "Erro ao recuperar usuário.",
    });
  }
});

router.patch("/me/onboarding", requireAuth, setOnboardingDone);

export default router;
