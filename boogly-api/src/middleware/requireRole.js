import { User } from "../models/user.model.js";

export function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      if (!req.userId) {
        return res.status(401).json({
          error: "Usuário não autenticado",
        });
      }

      const user = await User.findById(req.userId)
        .select("role");

      if (!user) {
        return res.status(401).json({
          error: "Usuário não encontrado",
        });
      }

      const role = user.role || "REGULAR_USER";

      if (!allowedRoles.includes(role)) {
        return res.status(403).json({
          error: "Acesso não autorizado",
        });
      }

      // Exige autenticação administrativa específica
      if (
        role === "ADMIN" &&
        req.authMethod !== "admin_password"
      ) {
        return res.status(403).json({
          error: "Autenticação administrativa necessária",
        });
      }

      req.userRole = role;

      return next();

    } catch (error) {
      console.error("[AUTHORIZATION]", error);

      return res.status(500).json({
        error: "Erro ao verificar permissões",
      });
    }
  };
}