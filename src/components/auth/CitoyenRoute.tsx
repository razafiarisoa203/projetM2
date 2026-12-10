import { Navigate, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { getHomeRouteForUser, isCitoyen } from "../../utils/roleUtils";

/**
 * Garde d'accès pour l'espace citoyen.
 * Autorise les comptes citoyen (et les admins).
 */
const CitoyenRoute = ({ children }: { children: any }) => {
  const auth = useContext(AuthContext) as any;
  const location = useLocation();
  if (!auth) return null;

  const { isAuthenticated, isProfileComplete, user } = auth;
  if (!isAuthenticated()) return <Navigate to="/" replace />;
  if (!isProfileComplete) return <Navigate to="/register-complete" replace />;

  if (!isCitoyen(user)) {
    return <Navigate to={getHomeRouteForUser(user)} replace state={{ from: location }} />;
  }
  return children;
};

export default CitoyenRoute;
