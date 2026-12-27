import {
  BanknoteIcon,
  BusIcon,
  CarIcon,
  CircleDollarSignIcon,
  ClapperboardIcon,
  DumbbellIcon,
  GiftIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  HomeIcon,
  LaptopIcon,
  ReceiptIcon,
  ScissorsIcon,
  ShoppingBagIcon,
  SmartphoneIcon,
  TagIcon,
  UtensilsIcon,
  WalletIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";

export const categoryIconOptions = [
  { value: "tag", label: "General", icon: TagIcon },
  { value: "food", label: "Comida", icon: UtensilsIcon },
  { value: "transport", label: "Transporte", icon: BusIcon },
  { value: "car", label: "Auto", icon: CarIcon },
  { value: "home", label: "Hogar", icon: HomeIcon },
  { value: "services", label: "Servicios", icon: ReceiptIcon },
  { value: "phone", label: "Celular", icon: SmartphoneIcon },
  { value: "software", label: "Software", icon: LaptopIcon },
  { value: "entertainment", label: "Entretenimiento", icon: ClapperboardIcon },
  { value: "personal-care", label: "Cuidado", icon: ScissorsIcon },
  { value: "health", label: "Salud", icon: HeartPulseIcon },
  { value: "shopping", label: "Compras", icon: ShoppingBagIcon },
  { value: "education", label: "Educación", icon: GraduationCapIcon },
  { value: "fitness", label: "Fitness", icon: DumbbellIcon },
  { value: "gifts", label: "Regalos", icon: GiftIcon },
  { value: "salary", label: "Sueldo", icon: BanknoteIcon },
  { value: "savings", label: "Ahorro", icon: WalletIcon },
  { value: "money", label: "Dinero", icon: CircleDollarSignIcon },
  { value: "tools", label: "Herramientas", icon: WrenchIcon },
] as const;

export const categoryIconMap = categoryIconOptions.reduce<
  Record<string, LucideIcon>
>((acc, option) => {
  acc[option.value] = option.icon;
  return acc;
}, {});

export const CATEGORY_COLOR_OPTIONS = [
  { value: "terracotta", label: "Terracota", hex: "#c85232" },
  { value: "sienna", label: "Siena", hex: "#935737" },
  { value: "ochre", label: "Ocre", hex: "#b87a24" },
  { value: "bronze", label: "Bronce", hex: "#8b7a5b" },
  { value: "olive", label: "Oliva", hex: "#6a7b3a" },
  { value: "forest", label: "Bosque", hex: "#386b4e" },
  { value: "spruce", label: "Pino", hex: "#2c6f6d" },
  { value: "slate-blue", label: "Azul pizarra", hex: "#3f607d" },
  { value: "cobalt", label: "Cobalto", hex: "#3a528a" },
  { value: "plum", label: "Ciruela", hex: "#6d4c78" },
  { value: "mauve", label: "Malva", hex: "#9c4e6b" },
  { value: "graphite", label: "Grafito", hex: "#4e4c46" },
] as const;

const colorMap: Record<string, string> = {
  // Warm editorial palette aligned with Gastly's paper / obsidian theme
  terracotta: "#c85232",
  sienna: "#935737",
  ochre: "#b87a24",
  bronze: "#8b7a5b",
  olive: "#6a7b3a",
  forest: "#386b4e",
  spruce: "#2c6f6d",
  "slate-blue": "#3f607d",
  cobalt: "#3a528a",
  plum: "#6d4c78",
  mauve: "#9c4e6b",
  graphite: "#4e4c46",
  // Legacy Tailwind color names mapped onto the same cohesive palette
  red: "#c85232",
  orange: "#b55d34",
  amber: "#b87a24",
  yellow: "#a9832a",
  lime: "#6a7b3a",
  green: "#386b4e",
  emerald: "#386b4e",
  teal: "#2c6f6d",
  cyan: "#366c75",
  sky: "#3f607d",
  blue: "#3f607d",
  indigo: "#3a528a",
  violet: "#6d4c78",
  purple: "#6d4c78",
  pink: "#9c4e6b",
  rose: "#b34d5d",
  fuchsia: "#854a74",
  slate: "#4e4c46",
  zinc: "#4e4c46",
  gray: "#5c5a53",
  default: "#8b7a5b",
};

export function getCategoryColorHex(color?: string) {
  if (!color) return colorMap.default;
  return colorMap[color.toLowerCase()] ?? color;
}
