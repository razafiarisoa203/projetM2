import { jwtDecode } from "jwt-decode";
import Cookies from "js-cookie";
import axiosConfig from "./axios.config";
import { citoyenService } from "./citoyenService";

const AUTH_TOKEN_KEY = "access_token";
const USER_PROFILE_KEY = "user_profile";

const isSecure = () => window.location.protocol === "https:";

// Lit le token brut (sans le décoder, sans vérifier l'expiration)
const getRawToken = () =>
  sessionStorage.getItem("app_jwt") ||
  localStorage.getItem(AUTH_TOKEN_KEY) ||
  Cookies.get(AUTH_TOKEN_KEY) ||
  null;

// Nettoyage local uniquement : aucun appel réseau, aucun appel à getToken().
// C'est ce qui évite la boucle infinie getToken -> logout -> getToken.
const clearSession = () => {
  if (typeof document !== "undefined") {
    // Supprimer tous les cookies (même hors js-cookie)
    document.cookie.split(";").forEach((c) => {
      const eqPos = c.indexOf("=");
      const name = eqPos > -1 ? c.substr(0, eqPos) : c;
      document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
    });
  }

  // Supprimer tous les cookies js-cookie (sécurité, redondance)
  Object.keys(Cookies.get()).forEach((cookieName) =>
    Cookies.remove(cookieName, { path: "/" })
  );

  if (typeof localStorage !== "undefined") localStorage.clear();
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
};

const enrichUserWithCitizen = async (user) => {
    if (!user || typeof user !== "object") return null;

    const idCitizen = user.id_citizen;
    const userId = user.user_id || user.id || authService.getUserId();

    if (!idCitizen) {
      return {
        ...user,
        user_id: userId,
        citizen: user.citizen ?? null,
      };
    }

    try {
      const citizenResponse = await citoyenService.getCitizenData(idCitizen);
      const citizen =
        citizenResponse?.citizen ||
        citizenResponse?.data?.citizen ||
        citizenResponse?.data?.data?.citizen ||
        citizenResponse?.data ||
        citizenResponse;

      return {
        ...user,
        user_id: userId,
        id_citizen: idCitizen,
        citizen,
      };
    } catch (citizenError) {
      console.warn(
        "Impossible de récupérer les données citoyen :",
        citizenError
      );
      return {
        ...user,
        user_id: userId,
        id_citizen: idCitizen,
        citizen: user.citizen ?? null,
      };
    }
  };

  const getFallbackUser = async (token) => {
    const userId = authService.getUserId();

    if (userId) {
      try {
        const response = await axiosConfig.get(`/serviceauth/users/${userId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          _retry: true,
        } as any);
        const userById =
          response.data?.user || response.data?.data || response.data;
        if (userById && typeof userById === "object") {
          return userById;
        }
      } catch (fallbackError) {
        console.warn(
          "Fallback /serviceauth/users/{id} indisponible :",
          fallbackError
        );
      }
    }

    const tokenInfo = authService.getUserInfo() || {};

    try {
      const verifyResponse = await axiosConfig.get(
        "/serviceauth/auth/verify-token",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          _retry: true,
        } as any
      );
      const verifyUser =
        verifyResponse.data?.user ||
        verifyResponse.data?.data?.user ||
        verifyResponse.data?.data ||
        (verifyResponse.data?.user_id || verifyResponse.data?.email
          ? verifyResponse.data
          : null);

      if (verifyUser && typeof verifyUser === "object") {
        return {
          ...tokenInfo,
          ...verifyUser,
          user_id:
            verifyUser.user_id ||
            verifyUser.id ||
            tokenInfo.user_id ||
            tokenInfo.sub ||
            userId,
        };
      }
    } catch (verifyError) {
      console.warn(
        "Fallback /serviceauth/auth/verify-token indisponible :",
        verifyError
      );
    }

    if (
      tokenInfo.user_id ||
      tokenInfo.sub ||
      tokenInfo.email ||
      tokenInfo.username
    ) {
      return {
        ...tokenInfo,
        user_id: tokenInfo.user_id || tokenInfo.sub || userId || null,
      };
    }

    return null;
  };

export const authService = {
  setToken: (token) => {
    try {
      const decodedToken = jwtDecode(token);
      if (!decodedToken) throw new Error("Invalid token");
      Cookies.set(AUTH_TOKEN_KEY, token, {
        expires: new Date(decodedToken.exp * 1000),
        secure: isSecure(),
        sameSite: "Strict",
        path: "/",
      });
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      // Remove deprecated storage
      localStorage.removeItem("userId");
      localStorage.removeItem("username");
    } catch (error) {
      console.error("Error setting token:", error);
    }
  },

  getToken: () => {
    const token = getRawToken();
    if (!token) return null;

    try {
      const decodedToken = jwtDecode(token);
      const currentTime = Date.now() / 1000;

      if (decodedToken.exp < currentTime) {
        // Token expiré : on ne l'utilise pas, mais on NE vide PAS la session,
        // sinon on perd aussi le profil (id_citizen) stocké dans sessionStorage.
        console.warn("Token expiré : non utilisé (session conservée).");
        return null;
      }

      return token;
    } catch (error) {
      console.error("Error decoding token:", error);
      clearSession();
      return null;
    }
  },

  decodedToken: () => {
    const token = authService.getToken();
    return token ? jwtDecode(token) : null;
  },

  setUserProfile: (profile) => {
    if (profile) sessionStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  },

  clearUserProfile: () => {
    sessionStorage.removeItem(USER_PROFILE_KEY);
  },

  isAuthenticated: () => {
    return !!authService.getToken();
  },

  getUserInfo: () => {
    const tokenUser = authService.decodedToken() || {};
    let profile = {};

    try {
      profile = JSON.parse(sessionStorage.getItem(USER_PROFILE_KEY) || "{}");
    } catch {
      profile = {};
    }

    return {
      ...tokenUser,
      ...(tokenUser.user || {}),
      ...profile,
    };
  },

  getUserById: async (userId) => {
    if (!userId) return null;

    const response = await axiosConfig.get(`/serviceauth/users/${userId}`);
    return response.data?.user || response.data;
  },

  getUserId: () => {
    const decodedToken = authService.decodedToken();
    if (decodedToken) {
      return decodedToken.user_id || decodedToken.sub;
    }
    return null;
  },

  getUsername: () => {
    const decodedToken = authService.decodedToken();
    if (decodedToken) {
      return decodedToken.username || "";
    }
    return "";
  },

  getUserProfile: async () => {
    const token = authService.getToken();
    if (!token) return null;

    try {
      const response = await axiosConfig.get("/serviceauth/auth/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const user = response.data?.user || response.data?.data || response.data;

      if (user) {
        return await enrichUserWithCitizen(user);
      }
    } catch (error) {
      console.warn(
        "Endpoint /serviceauth/auth/profile indisponible, utilisation du fallback :",
        error
      );
    }

    try {
      const fallbackUser = await getFallbackUser(token);
      if (fallbackUser) {
        return await enrichUserWithCitizen(fallbackUser);
      }
    } catch (fallbackError) {
      console.error(
        "Erreur lors de la récupération de l'utilisateur :",
        fallbackError
      );
    }

    return null;
  },

  updateUser: async ({
    user_pseudo,
    user_email,
    user_phone,
    user_password,
  }) => {
    const token = authService.getToken();
    if (!token) throw new Error("Token not found");
    try {
      const payload = {
        ...(user_pseudo !== undefined && user_pseudo !== null && { user_pseudo }),
        ...(user_email !== undefined && user_email !== null && { user_email }),
        ...(user_phone !== undefined && user_phone !== null && { user_phone }),
        ...(user_password !== undefined && user_password !== null && { user_password }),
      };

      const response = await axiosConfig.put(
        "/serviceauth/auth/profile",
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      return response.data;
    } catch (error) {
      console.error("Error updating user profile:", error);
      throw error;
    }
  },

  logout: async () => {
    try {
      // Token brut : on n'utilise pas getToken() pour éviter toute boucle
      const token = getRawToken();
      if (token) {
        // 2e argument = corps de la requête, 3e = config (headers)
        await axiosConfig.post(
          "/serviceauth/auth/logout",
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
    } catch (error) {
      // On log mais on ne bloque pas la déconnexion
      console.error("Error logging out:", error);
    } finally {
      clearSession();
    }
    return true;
  },

  login: async (user_email, user_password) => {
    try {
      const response = await axiosConfig.post("/serviceauth/auth/login", {
        user_email,
        user_password,
      });
      const { access_token } = response.data;
      if (access_token) {
        authService.setToken(access_token);
        return true;
      }
      return false;
    } catch (error) {
      console.error("Login error:", error);
      return false;
    }
  },

  register: async (users) => {
    try {
      const formData = new FormData();
      formData.append(
        "citizen_national_card_number",
        users.citizen_national_card_number
      );
      formData.append("citizen_name", users.citizen_name);
      formData.append("citizen_city", users.citizen_city);
      formData.append(
        "citizen_national_card_date",
        users.citizen_national_card_date
      );
      formData.append("citizen_work", users.citizen_work);
      formData.append("user_email", users.user_email);
      formData.append(
        "citizen_location_of_birth",
        users.citizen_location_of_birth
      );
      formData.append("citizen_adress", users.citizen_adress);
      formData.append(
        "citizen_national_card_location",
        users.citizen_national_card_location
      );
      formData.append("user_password", users.user_password);
      formData.append("citizen_date_of_birth", users.citizen_date_of_birth);
      formData.append("user_pseudo", users.user_pseudo);
      formData.append("citizen_father", users.citizen_father);
      formData.append("fokotany_id", users.fokotany_id);
      formData.append("citizen_lastname", users.citizen_lastname);
      formData.append("citizen_mother", users.citizen_mother);
      formData.append("user_phone", users.user_phone);
      formData.append("citizen_photo", users.citizen_photo);
      formData.append("municipality_id", users.municipality_id);

      return await axiosConfig.post(
        "/serviceauth/users/register-with-citizen",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
    } catch (e) {
      console.error("Erreur lors de l'enregistrement :", e);
      throw e;
    }
  },

  assignUserRoles: async (userId, roleIds) => {
    try {
      const token = authService.getToken();
      if (!token) throw new Error("No authentication token found");

      const response = await axiosConfig.post(
        `/serviceauth/users/${userId}/roles`,
        { role_ids: roleIds },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      return response.data;
    } catch (error) {
      console.error("Erreur lors de l'assignation des rôles:", error);
      throw error;
    }
  },

  registerUser: async (userData) => {
    try {
      const formData = new FormData();

      // Champs utilisateur
      formData.append("user_pseudo", userData.user_pseudo);
      formData.append("user_email", userData.user_email);
      formData.append("user_password", userData.user_password);
      formData.append("user_phone", userData.user_phone);
      formData.append("municipality_id", userData.municipality_id);

      // Champs citoyen
      if (userData.citizenData) {
        formData.append("citizen_name", userData.citizenData.citizen_name);
        formData.append(
          "citizen_lastname",
          userData.citizenData.citizen_lastname
        );
        formData.append(
          "citizen_national_card_number",
          userData.citizenData.citizen_national_card_number
        );
        formData.append("citizen_adress", userData.citizenData.citizen_adress);
        formData.append(
          "citizen_national_card_location",
          userData.citizenData.citizen_national_card_location
        );
        formData.append(
          "citizen_national_card_date",
          userData.citizenData.citizen_national_card_date
        );
        formData.append(
          "fokotany_formatted_id",
          userData.citizenData.fokotany_formatted_id // string
        );

        // Ajouter la photo si c'est un vrai File
        if (userData.citizenData?.citizen_photo instanceof File) {
          formData.append("citizen_photo", userData.citizenData.citizen_photo || "");
        }
      }

      // Vérification console avant envoi
      console.log("FormData à envoyer :");
      for (let [key, value] of formData.entries()) {
        console.log(key, value);
      }

      const response = await axiosConfig.post(
        "/serviceauth/users/register-with-citizen-short",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      return response.data;
    } catch (error) {
      console.error("Erreur lors de l'inscription:", error);
      console.error("Données reçues:", error.response?.data);
      throw error;
    }
  },

  resetPassword: async (email, token, newPassword) => {
    try {
      const response = await axiosConfig.post(
        "/serviceauth/auth/reset-password",
        {
          user_email: email,
          token: token,
          newPassword: newPassword,
        }
      );
      return response.data;
    } catch (error) {
      console.error("Error resetting password:", error);
      throw error;
    }
  },

  updateUserById: async (userId, payload) => {
    const token = authService.getToken();

    const response = await axiosConfig.put(
      `/serviceauth/users/${userId}`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  },

  deleteUserById: async (userId) => {
    const token = authService.getToken();

    const response = await axiosConfig.delete(`/serviceauth/users/${userId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  },

  // Met à jour partiellement l'utilisateur ET son citoyen en une seule requête.
  // Champs non fournis = inchangés (voir UpdateUserWithCitizenDto).
  updateUserWithCitizen: async (userId, formData) => {
    const token = authService.getToken();

    const response = await axiosConfig.patch(
      `/serviceauth/users/${userId}/with-citizen`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      }
    );

    return response.data;
  },

  createUserByAdmin: async (data) => {
    const formData = new FormData();
    const append = (key, value) => {
      if (value === undefined || value === null) return;
      if (typeof value === "string" && value.trim() === "") return;
      formData.append(key, value as any);
    };

    append("user_pseudo", data.user_pseudo);
    append("user_email", data.user_email);
    append("user_password", data.user_password);
    append("user_phone", data.user_phone);
    append("municipality_id", data.municipality_id);

    append("citizen_name", data.citizen_name);
    append("citizen_lastname", data.citizen_lastname);
    append("citizen_national_card_number", data.citizen_national_card_number);
    append("citizen_adress", data.citizen_adress);
    append("citizen_national_card_location", data.citizen_national_card_location);
    append("citizen_national_card_date", data.citizen_national_card_date);
    append("fokotany_formatted_id", data.fokotany_formatted_id);

    if (data.citizen_photo instanceof File) {
      formData.append("citizen_photo", data.citizen_photo);
    }

    const response = await axiosConfig.post(
      "/serviceauth/users/register-with-citizen-short",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );

    return response.data;
  },

  forgotPassword: async (email) => {
    try {
      // Appelle l'endpoint d'authentification pour enregistrer la demande.
      // Cet endpoint envoie déjà l'email automatiquement si l'adresse existe.
      const response = await axiosConfig.post(
        "/serviceauth/auth/forgot-password",
        {
          user_email: email,
        }
      );

      // La réponse de l'API indique si l'email a été envoyé
      return { success: true, emailSent: response.data?.emailSent || true };
    } catch (error) {
      console.error("Error in forgot password process:", error);
      throw error;
    }
  },
};