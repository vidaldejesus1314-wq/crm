/**
 * Configuración principal de NOVASTREAM Control
 */
export const CONFIG = {
  APPS_SCRIPT_URL:
    "https://script.google.com/macros/s/AKfycbwu7cZdMniPEeqSLNSR_HCWCgVb2bWl1OXJIfAb0gY-dZgTYBqjd2GmnvXbp5J-2JyI/exec",
  ADMIN_PIN: "7868",
  STORE_URL: "https://novastream-website.vercel.app/",
};

export const { APPS_SCRIPT_URL, ADMIN_PIN, STORE_URL } = CONFIG;

export const NOVASTREAM_PLANS = [
  "Netflix",
  "Disney+",
  "Max",
  "Prime Video",
  "Spotify",
  "Crunchyroll",
  "YouTube Premium",
  "Paramount+",
  "Apple TV+",
  "IPTV",
  "Canva Pro",
  "ChatGPT Plus",
];

export const DURATION_OPTIONS = [30, 90, 180, 365];

export default CONFIG;
