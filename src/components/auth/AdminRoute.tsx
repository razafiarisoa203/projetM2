import { Navigate, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { getHomeRouteForUser, isAdmin } from "../../utils/roleUtils";

/**
 * Garde d'accès pour l'espace admin.
 * Autorise uniquement les comptes ayant le rôle admin.
 */
const AdminRoute = ({ children }: { children: any }) => {
  const auth = useContext(AuthContext) as any;
  const location = useLocation();
  if (!auth) return null;

  const { isAuthenticated, isProfileComplete, user } = auth;
  if (!isAuthenticated()) return <Navigate to="/" replace />;
  if (!isProfileComplete) return <Navigate to="/register-complete" replace />;

  if (!isAdmin(user)) {
    return <Navigate to={getHomeRouteForUser(user)} replace state={{ from: location }} />;
  }
  return children;
};

export default AdminRoute;
