import { useState } from "react";
import { axiosConfig } from "../config/axiosConfig";
import { useAuthContext } from "../contexts/authContext";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

export const useLogout = () => {
  const [loading, setLoading] = useState(false);

  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setAuthUser } = useAuthContext();

  const logout = async () => {
    setLoading(true);
    // The session only lives in this browser: an expired token or a server error must not keep the user in
    await axiosConfig.get("/auth/logout").catch(() => {});
    localStorage.removeItem("accessToken");
    setAuthUser(null);
    navigate("/login");
    toast.success(t("server.auth.messages.logout_success"));
    setLoading(false);
  };
  return { loading, logout };
};
