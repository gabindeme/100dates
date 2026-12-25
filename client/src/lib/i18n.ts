import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json";
import fr from "../locales/fr.json";
import es from "../locales/es.json";
import de from "../locales/de.json";

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    es: { translation: es },
    de: { translation: de },
  },
  lng: localStorage.getItem("i18nextLng") || navigator.language.split("-")[0] || "en",
  // The browser may use a language we do not have
  fallbackLng: "en",
});

export const listOfLocales = ["en", "fr", "es", "de"];

const localeNames: { [key: string]: string } = {
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
};

export const getFullNamesOfLocales = (locale: string) => {
  return localeNames[locale] || "";
};
