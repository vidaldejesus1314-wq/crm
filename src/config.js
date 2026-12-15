/**
 * Configuración principal de NOVASTREAM Control v2
 */
export const CONFIG = {
  APPS_SCRIPT_URL:
    "https://script.google.com/macros/s/AKfycbwu7cZdMniPEeqSLNSR_HCWCgVb2bWl1OXJIfAb0gY-dZgTYBqjd2GmnvXbp5J-2JyI/exec",
  ADMIN_PIN: "7868",
  STORE_URL: "https://novastream-website.vercel.app/",
};

export const { APPS_SCRIPT_URL, ADMIN_PIN, STORE_URL } = CONFIG;

/**
 * Catálogo base inicial (editable 100% desde la pestaña "Precios y Servicios" y sincronizado con Sheets)
 */
export const DEFAULT_CATALOG = [
  {
    id: "cat-netflix",
    nombre: "Netflix",
    categoria: "Individual",
    precio_bs: 4800,
    referencia_usd: "$3.50",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-disney",
    nombre: "Disney+",
    categoria: "Individual",
    precio_bs: 3800,
    referencia_usd: "$2.80",
    duracion_dias: 30,
    cupos_cuenta_madre: 6,
    activo: true,
  },
  {
    id: "cat-max",
    nombre: "Max",
    categoria: "Individual",
    precio_bs: 2500,
    referencia_usd: "$2.00",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-prime",
    nombre: "Prime Video",
    categoria: "Individual",
    precio_bs: 2500,
    referencia_usd: "$2.00",
    duracion_dias: 30,
    cupos_cuenta_madre: 6,
    activo: true,
  },
  {
    id: "cat-spotify",
    nombre: "Spotify",
    categoria: "Individual",
    precio_bs: 4500,
    referencia_usd: "$3.20",
    duracion_dias: 30,
    cupos_cuenta_madre: 6,
    activo: true,
  },
  {
    id: "cat-iptv",
    nombre: "IPTV",
    categoria: "Individual",
    precio_bs: 3000,
    referencia_usd: "$2.50",
    duracion_dias: 30,
    cupos_cuenta_madre: 3,
    activo: true,
  },
  {
    id: "cat-crunchyroll",
    nombre: "Crunchyroll",
    categoria: "Individual",
    precio_bs: 2500,
    referencia_usd: "$2.00",
    duracion_dias: 30,
    cupos_cuenta_madre: 4,
    activo: true,
  },
  {
    id: "cat-youtube",
    nombre: "YouTube Premium",
    categoria: "Individual",
    precio_bs: 3800,
    referencia_usd: "$2.80",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-canva",
    nombre: "Canva Pro",
    categoria: "Productividad",
    precio_bs: 3500,
    referencia_usd: "$2.50",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-gemini",
    nombre: "Gemini Pro",
    categoria: "Productividad",
    precio_bs: 9500,
    referencia_usd: "$7.00",
    duracion_dias: 365,
    cupos_cuenta_madre: 1,
    activo: true,
  },
  {
    id: "cat-chatgpt",
    nombre: "ChatGPT Plus",
    categoria: "Productividad",
    precio_bs: 6500,
    referencia_usd: "$5.00",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-combo-nd",
    nombre: "Netflix + Disney+",
    categoria: "Combo",
    precio_bs: 9100,
    referencia_usd: "$6.50",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-combo-ndp",
    nombre: "Disney + Netflix + Prime Video",
    categoria: "Combo",
    precio_bs: 9700,
    referencia_usd: "$7.00",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
  {
    id: "cat-combo-full",
    nombre: "Netflix + Disney + Max + Prime Video",
    categoria: "Combo",
    precio_bs: 13400,
    referencia_usd: "$9.80",
    duracion_dias: 30,
    cupos_cuenta_madre: 5,
    activo: true,
  },
];

export const NOVASTREAM_PLANS = DEFAULT_CATALOG.map((item) => item.nombre);

export const DURATION_OPTIONS = [30, 90, 180, 365];

export default CONFIG;
