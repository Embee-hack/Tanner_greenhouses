import { activeFarmKeys, farmHome } from '@/lib/farmAvailability.js';
import { Beef, Egg, Sprout } from "lucide-react";

export const MODULE_STORAGE_KEY = "tgh_last_module";

export const moduleRegistry = {
  greenhouse: {
    key: "greenhouse",
    label: "Greenhouse Management",
    shortLabel: "Greenhouse",
    description: "Plan crop cycles, record daily care, and follow every harvest through to sale.",
    path: "/greenhouse",
    openPath: "/Dashboard",
    icon: Sprout,
    accent: "bg-card",
    border: "border-border",
    iconClass: "text-emerald-500",
    buttonClass: "bg-primary hover:bg-primary/90 text-primary-foreground",
    themeClass: "",
  },
  poultry: {
    key: "poultry",
    label: "Poultry Management",
    shortLabel: "Poultry",
    description: "Track houses, flocks, production, health, feed, sales, and farm performance.",
    path: "/poultry",
    openPath: "/poultry",
    icon: Egg,
    accent: "bg-card",
    border: "border-border",
    iconClass: "text-[hsl(32_95%_61%)]",
    buttonClass: "bg-primary hover:bg-primary/90 text-primary-foreground",
    themeClass: "module-theme-poultry",
  },
  goats: {
    key: "goats",
    label: "Goat Farm Management",
    shortLabel: "Goat Farm",
    description: "Manage pens, goat registry, breeding, health, weights, feed, and finances.",
    path: "/goats",
    openPath: "/goats",
    icon: Beef,
    accent: "bg-card",
    border: "border-border",
    iconClass: "text-[hsl(35_54%_58%)]",
    buttonClass: "bg-primary hover:bg-primary/90 text-primary-foreground",
    themeClass: "module-theme-goats",
  },
};

export const moduleList = activeFarmKeys.map(key => moduleRegistry[key]);

export const isModuleKey = (value) => activeFarmKeys.includes(value);

export const getStoredModuleKey = () => {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(MODULE_STORAGE_KEY);
  return isModuleKey(value) ? value : null;
};

export const setStoredModuleKey = (value) => {
  if (typeof window === "undefined" || !isModuleKey(value)) return;
  window.localStorage.setItem(MODULE_STORAGE_KEY, value);
};

export const getModuleOpenPath = (value) => {
  const moduleItem = isModuleKey(value) && moduleRegistry[value];
  return moduleItem?.openPath || farmHome;
};
