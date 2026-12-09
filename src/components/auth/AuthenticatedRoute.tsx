import { Navigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { getHomeRouteForUser } from "../../utils/roleUtils";

const AuthenticatedRoute = ({ children }: { children: any }) => {
  const auth = useContext(AuthContext) as any;

  if (!auth) {
    return null;
  }

  const { isAuthenticated, isProfileComplete, user } = auth;

  if (!isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  // L'utilisateur est déjà complet : rediriger selon son rôle.
  if (isProfileComplete) {
    return <Navigate to={getHomeRouteForUser(user)} replace />;
  }

  return children;
};

export default AuthenticatedRoute;
