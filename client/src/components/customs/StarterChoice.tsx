import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PenLine, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { axiosConfig } from "@/config/axiosConfig";

interface StarterChoiceProps {
  /** Called once the 100 ideas are in the list. */
  onAdded: () => void;
  onStartFromScratch: () => void;
}

/** Shown while the list is empty: start with 100 ideas, or write one's own. */
export const StarterChoice = ({ onAdded, onStartFromScratch }: StarterChoiceProps) => {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);

  const addIdeas = async () => {
    setAdding(true);
    try {
      const response = await axiosConfig.post("/dates/starter");
      toast.success(t(response.data.message));
      onAdded();
    } catch (error: any) {
      toast.error(t(error.response?.data?.error || "errors.save_failed"));
      setAdding(false);
    }
  };

  return (
    <section className="max-w-3xl mx-auto py-8">
      <h2 className="text-2xl font-semibold text-center">{t("dates.starter.title")}</h2>
      <p className="mt-2 mb-6 text-center text-muted-foreground">{t("dates.starter.description")}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="justify-between">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              {t("dates.starter.ideas_title")}
            </CardTitle>
            <CardDescription>{t("dates.starter.ideas_description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" disabled={adding} onClick={addIdeas}>
              {t("dates.starter.ideas_action")}
            </Button>
          </CardContent>
        </Card>
        <Card className="justify-between">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PenLine className="w-5 h-5 text-primary" />
              {t("dates.starter.scratch_title")}
            </CardTitle>
            <CardDescription>{t("dates.starter.scratch_description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" disabled={adding} onClick={onStartFromScratch}>
              {t("dates.starter.scratch_action")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};
