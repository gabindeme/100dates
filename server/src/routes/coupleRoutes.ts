import express, { Router } from "express";
import {
  acceptInvitation,
  cancelInvitation,
  createInvitation,
  getCouple,
  getInvitation,
  leaveCouple,
} from "../controllers/coupleController.js";
import { verifyToken } from "../middlewares/verifyToken.js";

export const coupleRouter: Router = express.Router();

// GET /api/couple - Get the partner and the pending invitation of the user
coupleRouter.get("/", verifyToken(), getCouple);

// DELETE /api/couple - Separate from the partner
coupleRouter.delete("/", verifyToken(), leaveCouple);

// POST /api/couple/invitation - Create an invitation, replacing the previous one
coupleRouter.post("/invitation", verifyToken(), createInvitation);

// DELETE /api/couple/invitation - Revoke the pending invitation
coupleRouter.delete("/invitation", verifyToken(), cancelInvitation);

// GET /api/couple/invitations/:code - See who sent an invitation (public)
coupleRouter.get("/invitations/:code", getInvitation);

// POST /api/couple/invitations/:code/accept - Accept an invitation
coupleRouter.post("/invitations/:code/accept", verifyToken(), acceptInvitation);
