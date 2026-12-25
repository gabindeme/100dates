import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Heart, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { axiosConfig } from "@/config/axiosConfig";
import { InvitationInterface, PartnerInterface } from "@/interfaces/Couple";

export const PartnerCard = () => {
  const { t, i18n } = useTranslation();
  const [partner, setPartner] = useState<PartnerInterface | null>(null);
  const [invitation, setInvitation] = useState<InvitationInterface | null>(null);
  const [loading, setLoading] = useState(true);
  const [openUnlinkDialog, setOpenUnlinkDialog] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setLoading(true);
    try {
      await action();
    } catch (error: any) {
      toast.error(t(error.response?.data?.error || "errors.network"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    run(async () => {
      const { data } = await axiosConfig.get("/couple");
      setPartner(data.partner);
      setInvitation(data.invitation);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invite = () =>
    run(async () => {
      const { data } = await axiosConfig.post("/couple/invitation");
      setInvitation(data);
    });

  const cancelInvitation = () =>
    run(async () => {
      const { data } = await axiosConfig.delete("/couple/invitation");
      setInvitation(null);
      toast.success(t(data.message));
    });

  const unlink = () =>
    run(async () => {
      const { data } = await axiosConfig.delete("/couple");
      setPartner(null);
      setOpenUnlinkDialog(false);
      toast.success(t(data.message));
    });

  const link = invitation ? `${window.location.origin}/invite/${invitation.code}` : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("pages.account.partner.copied"));
    } catch {
      toast.error(t("pages.account.partner.copy_failed"));
    }
  };

  return (
    <Card className="w-full max-w-4xl p-4 shadow-xl rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HeartHandshake className="w-5 h-5 text-accent" />
          {t("pages.account.partner.title")}
        </CardTitle>
        <CardDescription>{t(partner ? "pages.account.partner.linked_description" : "pages.account.partner.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {partner ? (
          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="w-12 h-12">
              <AvatarImage src={partner.avatar} alt="" className="object-cover object-center w-full h-full rounded-full" />
            </Avatar>
            <div className="flex-1">
              <p className="flex items-center gap-2 font-medium">
                {partner.forename} {partner.name}
                <Heart className="w-4 h-4 text-pink-500 fill-pink-500" />
              </p>
              <p className="text-sm text-muted-foreground">{partner.username}</p>
            </div>
            <Button variant="outline" disabled={loading} onClick={() => setOpenUnlinkDialog(true)}>
              {t("pages.account.partner.unlink")}
            </Button>
          </div>
        ) : invitation ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={link} aria-label={t("pages.account.partner.link_label")} onFocus={(e) => e.target.select()} />
              <Button onClick={copyLink} className="gap-2">
                <Copy className="w-4 h-4" />
                {t("pages.account.partner.copy")}
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {t("pages.account.partner.expires", {
                  date: new Date(invitation.expiresAt).toLocaleDateString(i18n.language, { day: "numeric", month: "long" }),
                })}
              </p>
              <Button variant="ghost" size="sm" disabled={loading} onClick={cancelInvitation}>
                {t("pages.account.partner.cancel_invitation")}
              </Button>
            </div>
          </div>
        ) : (
          <Button onClick={invite} disabled={loading}>
            {t("pages.account.partner.invite")}
          </Button>
        )}
      </CardContent>

      <Dialog open={openUnlinkDialog} onOpenChange={setOpenUnlinkDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("pages.account.partner.unlink_title", { name: partner?.forename })}</DialogTitle>
            <DialogDescription>{t("pages.account.partner.unlink_description")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenUnlinkDialog(false)}>
              {t("global.buttons.cancel")}
            </Button>
            <Button variant="destructive" disabled={loading} onClick={unlink}>
              {t("pages.account.partner.unlink")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
