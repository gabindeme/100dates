import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getRegisterSchema } from "@/lib/zod/schemas/auth/zod";
import { useAuthContext } from "@/contexts/authContext";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { axiosConfig } from "@/config/axiosConfig";
import { toast } from "sonner";
import { getGoogleIdToken } from "@/lib/googleAuth";
import { RegisterForm } from "@/components/customs/registerForm";

export const RegisterGoogleForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { setAuthUser } = useAuthContext();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);

  const userData = location.state;

  useEffect(() => {
    if (!userData) {
      navigate("/login", { replace: true });
    }
  }, [userData, navigate]);

  if (!userData) return null;

  const { email } = userData;
  // A Google account may have no display name
  const name: string = userData.name ?? "";

  const defaultValues = {
    name: name.split(" ").slice(1).join(" ") || "",
    forename: name.split(" ")[0] || "",
    username: name.replace(/\s+/g, "").toLowerCase(),
    email: email,
    password: "",
    confirmPassword: "",
  };

  const registerSchema = getRegisterSchema(t);
  async function register(values: z.infer<typeof registerSchema>) {
    try {
      setLoading(true);
      const idToken = await getGoogleIdToken();
      if (!idToken) {
        toast.error(t("server.auth.errors.google_invalid"));
        navigate("/login", { replace: true });
        return;
      }
      const response = await axiosConfig.post("/auth/register", { ...values, idToken });
      toast.success(t(response.data.message));
      localStorage.setItem("accessToken", response.data.accessToken);
      setAuthUser(response.data.user);
      navigate("/");
    } catch (error: any) {
      toast.error(t(error.response?.data?.error || "errors.network"));
    } finally {
      setLoading(false);
    }
  }

  return <RegisterForm onSubmit={register} defaultValues={defaultValues} disabledFields={["email"]} loading={loading} oauth={false} />;
};
