/**
 * Stockage du JWT applicatif (celui retourné par le backend Service Auth,
 * PAS le sso_token Keycloak) dans sessionStorage.
 */

const APP_JWT_KEY = "app_jwt";

export const setAppToken = (token) => {
  if (!token) return;
  // Nouveau compte connecté : le profil en cache appartient à la session précédente.
  // Sans ce nettoyage, l'ancien profil (et ses rôles, ex. superadmin) reste fusionné
  // dans getUserInfo() et fausse la détection du rôle.
  const previous = sessionStorage.getItem(APP_JWT_KEY);
  if (previous && previous !== token) {
    sessionStorage.removeItem("user_profile");
  }
  sessionStorage.setItem(APP_JWT_KEY, token);
};

export const getAppToken = () => {
  return sessionStorage.getItem(APP_JWT_KEY);
};

export const clearAppToken = () => {
  sessionStorage.removeItem(APP_JWT_KEY);
};

export const authHeader = () => {
  const token = getAppToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export default { setAppToken, getAppToken, clearAppToken, authHeader };
