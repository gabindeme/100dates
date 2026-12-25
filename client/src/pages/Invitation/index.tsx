import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { Loading } from "@/components/customs/loading";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { axiosConfig } from "@/config/axiosConfig";
import { useAuthContext } from "@/contexts/authContext";
import { clearPendingInvitation, savePendingInvitation } from "@/lib/pendingInvitation";

export const Invitation = () => {
  const { code = "" } = useParams();
  const { t } = useTranslation();
  const { authUser } = useAuthContext();
  const navigate = useNavigate();
  const [inviter, setInviter] = useState<{ forename: string; avatar?: string } | null>(null);
  const [error, setError] = useState("");
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (authUser) clearPendingInvitation();
  }, [authUser]);

  useEffect(() => {
    axiosConfig
      .get(`/couple/invitations/${encodeURIComponent(code)}`)
      .then((response) => setInviter(response.data.inviter))
      .catch((err) => setError(err.response?.data?.error || "errors.network"));
  }, [code]);

  const accept = async () => {
    setAccepting(true);
    try {
      const response = await axiosConfig.post(`/couple/invitations/${encodeURIComponent(code)}/accept`);
      toast.success(t(response.data.message));
      navigate("/", { replace: true });
    } catch (err: any) {
      setError(err.response?.data?.error || "errors.network");
    } finally {
      setAccepting(false);
    }
  };

  if (!inviter && !error) return <Loading />;

  return (
    <div className="flex items-center justify-center min-h-svh px-4 py-8">
      <div className="flex flex-col items-center w-full max-w-md gap-6 p-8 text-center shadow-xl bg-background rounded-2xl">
        {error || !inviter ? (
          <>
            <Heart className="w-12 h-12 opacity-20" />
            <p>{t(error)}</p>
            <Button asChild variant="outline">
              <Link to="/">{t("pages.invitation.home")}</Link>
            </Button>
          </>
        ) : (
          <>
            <Avatar className="w-20 h-20">
              <AvatarImage src={inviter.avatar} alt="" className="object-cover object-center w-full h-full rounded-full" />
            </Avatar>
            <h1 className="text-2xl font-semibold">{t("pages.invitation.title", { name: inviter.forename })}</h1>
            <p className="text-muted-foreground">{t("pages.invitation.description")}</p>
            {authUser ? (
              <div className="flex flex-col w-full gap-2">
                <Button onClick={accept} disabled={accepting}>
                  {t("pages.invitation.accept")}
                </Button>
                <Button asChild variant="ghost">
                  <Link to="/">{t("pages.invitation.decline")}</Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col w-full gap-2">
                <Button asChild onClick={() => savePendingInvitation(code)}>
                  <Link to="/register">{t("pages.invitation.register")}</Link>
                </Button>
                <Button asChild variant="outline" onClick={() => savePendingInvitation(code)}>
                  <Link to="/login">{t("pages.invitation.login")}</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
