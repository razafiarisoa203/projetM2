import { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import keycloak from "../../auth/keycloak";
import { handleSsoLogin } from "../../auth/ssoFlow";
import { AuthContext } from "../../context/AuthContext";
import { getHomeRouteForUser } from "../../utils/roleUtils";
import { getProfileCompletion } from "../../utils/profileUtils";

/**
 * Page de callback appelée par Keycloak après authentification.
 * Attend que keycloak-js soit authentifié puis lance le flux SSO.
 * Après connexion, vérifie le profil et le rôle pour rediriger vers le bon espace.
 */
export default function Callback() {
  const navigate = useNavigate();
  const { refreshUser } = useContext(AuthContext) as any;

  useEffect(() => {
    let active = true;

    const process = async () => {
      const started = Date.now();
      while (!keycloak.authenticated || !keycloak.token) {
        if (!active) return;
        if (Date.now() - started > 15000) {
          if (active) navigate("/", { replace: true });
          return;
        }
        await new Promise((r) => setTimeout(r, 100));
      }

      try {
        const result = await handleSsoLogin(keycloak.token);
        if (!active) return;

        if (result.loggedIn) {
          const freshUser = await refreshUser();
          if (!active) return;

          const profileStatus = getProfileCompletion(freshUser);
          if (!profileStatus.complete) {
            navigate("/register-complete", { replace: true });
            return;
          }

          // Vérification du rôle après connexion
          navigate(getHomeRouteForUser(freshUser), { replace: true });
          return;
        }

        if ("needsCitizenForm" in result) {
          navigate("/register-complete", { replace: true });
        }
      } catch (err) {
        console.error("[Callback] Erreur SSO:", err);
        if (active) navigate("/", { replace: true });
      }
    };

    process();

    return () => {
      active = false;
    };
  }, [navigate, refreshUser]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-green-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Connexion en cours...</p>
      </div>
    </div>
  );
}
