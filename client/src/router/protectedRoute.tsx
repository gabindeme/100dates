import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuthContext } from "../contexts/authContext";
import { getPendingInvitation } from "@/lib/pendingInvitation";

export const ProtectedRoute = ({ authRequired, role, children }: { authRequired: boolean; role?: string; children: ReactNode }) => {
  const { authUser } = useAuthContext();

  if (authUser && role && authUser.role !== role) {
    return <Navigate to="/" />;
  }

  if (authRequired && !authUser) {
    return <Navigate to="/login" />;
  }

  // Just signed in from an invitation: back to it. The invitation page forgets it, so this happens once.
  const pendingInvitation = getPendingInvitation();
  if (authUser && pendingInvitation) {
    return <Navigate to={`/invite/${pendingInvitation}`} replace />;
  }

  if (!authRequired && authUser) {
    return <Navigate to="/" />;
  }

  return children;
};
