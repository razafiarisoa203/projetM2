import Keycloak from "keycloak-js";
import { ENV } from "../config/env";

const keycloak = new Keycloak({
  url: ENV.KEYCLOAK_URL,
  realm: ENV.KEYCLOAK_REALM,
  clientId: ENV.KEYCLOAK_CLIENT_ID,
});


export const keycloakInitOptions = {
  onLoad: "check-sso",
  pkceMethod: "S256",
  checkLoginIframe: false,
  locale: "fr",
};

export default keycloak;
