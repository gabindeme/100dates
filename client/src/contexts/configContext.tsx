import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { axiosConfig } from "@/config/axiosConfig";

type ConfigMap = Record<string, string>;

// Used until an admin has saved a value. An empty accent keeps the colour of the theme.
const DEFAULT_CONFIG: ConfigMap = {
  APP_NAME: "100 Dates",
  ACCENT_COLOR: "",
};

interface ConfigContextType {
  configValues: ConfigMap;
  getConfigValue: (keys: string[]) => Promise<ConfigMap>;
  updateConfigValues: (config: ConfigMap) => void;
}

const ConfigContext = createContext<ConfigContextType | null>(null);

interface ConfigProviderProps {
  children: ReactNode;
}

export const ConfigProvider: React.FC<ConfigProviderProps> = ({ children }) => {
  const [configValues, setConfigValues] = useState<ConfigMap>({});

  const loadConfig = useCallback(
    async (keys: string[]) => {
      const missingKeys = keys.filter((key) => !(key in configValues));
      if (missingKeys.length === 0) {
        return configValues;
      }

      try {
        const res = await axiosConfig.get(`/config?keys=${missingKeys.join(",")}`);
        const foundConfig = res.data.config;

        const configMap: ConfigMap = Object.fromEntries(missingKeys.map((key) => [key, DEFAULT_CONFIG[key] ?? ""]));

        for (const c of foundConfig) {
          // Former placeholder, which the admin form could save as a real value
          if (c.value && c.value !== "__NOT_FOUND__") {
            configMap[c.key] = c.value;
          }
        }

        setConfigValues((prevConfig) => ({ ...prevConfig, ...configMap }));
        return { ...configValues, ...configMap };
      } catch (err: any) {
        console.error("Config fetch failed:", err.response?.status, err.response?.data);
        return { ...DEFAULT_CONFIG, ...configValues };
      }
    },
    [configValues],
  );

  const getConfigValue = useCallback(
    async (keys: string[]): Promise<ConfigMap> => {
      return loadConfig(keys);
    },
    [loadConfig],
  );

  const updateConfigValues = useCallback((config: ConfigMap) => {
    setConfigValues((prevConfig) => ({ ...prevConfig, ...config }));
  }, []);

  return <ConfigContext.Provider value={{ configValues, getConfigValue, updateConfigValues }}>{children}</ConfigContext.Provider>;
};

export const useConfigContext = (): ConfigContextType => {
  const context = useContext(ConfigContext);
  if (context === null) {
    throw new Error("useConfigContext must be used within a ConfigProvider");
  }
  return context;
};
