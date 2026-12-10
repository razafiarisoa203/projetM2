import { Navigate, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { getHomeRouteForUser } from "../../utils/roleUtils";

const ProfileRequiredRoute = ({ children }: { children: any }) => {
  const auth = useContext(AuthContext) as any;
  const location = useLocation();

  if (!auth) {
    return null;
  }

  const { isAuthenticated, isProfileComplete, user } = auth;

  if (!isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  if (!isProfileComplete) {
    return <Navigate to="/register-complete" replace />;
  }

  // Redirection par r?le apr?s connexion
  const home = getHomeRouteForUser(user);

  // Aucun r?le assign? : forcer la page d'attente (sauf si on y est d?j?)
  if (home === "/acces") {
    if (location.pathname !== "/acces") return <Navigate to="/acces" replace />;
    return children;
  }

  // Si l'utilisateur a un r?le mais est sur /acces, le renvoyer vers son espace
  if (location.pathname === "/acces") {
    return <Navigate to={home} replace />;
  }

  const onDashboard = location.pathname === "/dashboard-client" || location.pathname === "/dashboard";
  if (onDashboard && home !== "/dashboard-client") {
    return <Navigate to={home} replace />;
  }

  return children;
};

export default ProfileRequiredRoute;
