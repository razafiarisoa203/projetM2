import { Navigate, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { isSuperAdmin } from "../../utils/roleUtils";

const SuperAdminRoute = ({ children }: { children: any }) => {
  const auth = useContext(AuthContext) as any;
  const location = useLocation();

  if (!auth) return null;

  const { isAuthenticated, isProfileComplete, user } = auth;

  if (!isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  if (!isProfileComplete) {
    return <Navigate to="/register-complete" replace />;
  }

  if (!isSuperAdmin(user)) {
    return <Navigate to="/dashboard-client" replace state={{ from: location }} />;
  }

  return children;
};

export default SuperAdminRoute;
