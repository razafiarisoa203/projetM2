import axiosConfig from "./axios.config";
import { getAppToken } from "./tokenStorage";

const APP_ID = Number(import.meta.env.VITE_APP_ID) || 15;

// Service pour la gestion des rôles
export const roleService = {
  // Récupérer tous les rôles pour l'application
  async getRoles(appId = APP_ID) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      const response = await axiosConfig.get(`serviceauth/roles/application/${appId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Selon le backend, la réponse peut être dans data.data ou juste data
      if (!response.data || !Array.isArray(response.data.data)) throw new Error('Format de réponse inattendu pour les rôles');
      return response.data.data;
    } catch (error) {
      throw error;
    }
  },

  // Attribuer un rôle à un utilisateur pour l'application
  async assignUserRoles(userId, roleIds, appId = APP_ID) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      if (!userId || !Array.isArray(roleIds) || roleIds.length === 0) throw new Error('userId et roleIds sont requis');
      const payload = { role_ids: roleIds, application_id: appId };
      const response = await axiosConfig.post(`serviceauth/users/${userId}/roles`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Retirer des rôles à un utilisateur
  async removeUserRoles(userId, roleIds, appId = APP_ID) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      if (!userId || !Array.isArray(roleIds) || roleIds.length === 0) throw new Error('userId et roleIds sont requis');
      const payload = { role_ids: roleIds, application_id: appId };
      const response = await axiosConfig.patch(`serviceauth/users/${userId}/roles`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Récupérer les rôles d'un utilisateur pour l'application.
  // NB: l'API n'expose pas GET /users/{id}/roles. Les rôles sont embarqués
  // dans l'utilisateur (appUserRoles). On ne retombe JAMAIS sur /roles sans
  // filtre utilisateur : cela renverrait tous les rôles de toutes les apps.
  async getUserRoles(userId) {
    try {
      if (!userId) return [];

      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');

      const response = await axiosConfig.get(`serviceauth/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const user = response.data?.user || response.data?.data || response.data || {};
      const raw = user?.appUserRoles || user?.roles || response.data?.appUserRoles || [];
      const list = Array.isArray(raw) ? raw : [];

      return list
        .map((item) => {
          const role = item?.role || item || {};
          return {
            id: role.id ?? role.role_id,
            role_id: role.role_id ?? role.id,
            role_name: role.role_name ?? role.name,
            role_slug: role.role_slug ?? role.slug ?? '',
            application: role.application,
            application_id: role.application_id ?? role.application?.app_id,
          };
        })
        .filter((r) => r.role_id || r.id || r.role_name || r.role_slug);
    } catch (error) {
      console.error('Erreur lors de la récupération des rôles utilisateur:', error);
      return [];
    }
  },

  // Récupérer tous les utilisateurs avec leurs rôles pour l'application
  async getAllUsers() {
    try {
      const token = getAppToken();
      if (!token) {
        console.error('Aucun token d\'authentification trouvé');
        throw new Error('Non authentifié');
      }

      const appId = import.meta.env.VITE_APP_ID;
      console.log('ID de l\'application pour le filtrage:', appId);

      const normalizeUserData = (user) => ({
        id: user.id || user.user_id,
        user_id: user.user_id || user.id,
        user_pseudo: user.user_pseudo || user.username || user.email?.split('@')[0] || 'Utilisateur',
        user_email: user.user_email || user.email,
        email: user.email || user.user_email,
        citizen_name: user.citizen_name || user.first_name || user.name?.split(' ')[0] || '',
        citizen_lastname: user.citizen_lastname || user.last_name || user.name?.split(' ').slice(1).join(' ') || '',
        created_at: user.created_at || new Date().toISOString(),
        updated_at: user.updated_at || null,
        ...user
      });
      try {
        const response = await axiosConfig.get(
          'serviceauth/users',
          {
            params: {
              application_id: appId
            },
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000
          }
        );

        let users = [];
        if (response.data && Array.isArray(response.data.data)) {
          users = response.data.data.map(normalizeUserData);

          if (users.length > 0) {
            return users;
          }
        } else if (Array.isArray(response.data)) {
          users = response.data.map(normalizeUserData);
          return users;
        }
      } catch (filterError) {

      }

      console.log('Tentative de récupération de tous les utilisateurs...');
      try {
        const fallbackResponse = await axiosConfig.get(
          'serviceauth/users',
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000
          }
        );

        console.log('Réponse de l\'API pour tous les utilisateurs (sans filtre):', {
          status: fallbackResponse.status,
          data: fallbackResponse.data
        });

        let allUsers = [];
        if (fallbackResponse.data && Array.isArray(fallbackResponse.data.data)) {
          allUsers = fallbackResponse.data.data.map(normalizeUserData);
        } else if (Array.isArray(fallbackResponse.data)) {
          allUsers = fallbackResponse.data.map(normalizeUserData);
        } else {
          console.error('Format de réponse inattendu pour les utilisateurs:', fallbackResponse.data);
          throw new Error('Format de réponse inattendu pour les utilisateurs');
        }

        console.log(`Nombre total d'utilisateurs récupérés: ${allUsers.length}`);

        if (allUsers.length > 0) {
          return allUsers;
        }

        return [];

      } catch (fallbackError) {
        console.error('Échec de la récupération de tous les utilisateurs:', fallbackError);
        return [];
      }
    } catch (error) {
      console.error('Erreur lors de la récupération des utilisateurs:', error);
      return [];
    }
  },

  async getUserRolesForApp(appId, token) {
    const authToken = token || getAppToken();
    if (!authToken) {
      console.error('Aucun token fourni pour la récupération des rôles');
      return [];
    }

    try {
      console.log(`Récupération des rôles pour l'application ${appId}...`);

      const response = await axiosConfig.get(`/serviceauth/roles/${appId}`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      console.log('Réponse complète des rôles:', response);

      // Gestion de différentes structures de réponse
      if (response.data) {
        if (Array.isArray(response.data)) {
          return response.data;
        } else if (response.data.roles) {
          return response.data.roles;
        } else if (response.data.data?.roles) {
          return response.data.data.roles;
        } else if (response.data.data && Array.isArray(response.data.data)) {
          return response.data.data;
        }
      }

      console.warn('Format de réponse inattendu pour les rôles:', response.data);
      return [];

    } catch (error) {
      console.error('Erreur lors de la récupération des rôles:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });
      return [];
    }
  },

  async createRole(data, appId = APP_ID) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      const payload = {
        role_name: data.role_name,
        role_slug: data.role_slug,
        app_id: appId 
      };
      const response = await axiosConfig.post('serviceauth/roles', payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async updateRole(roleId, data) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      const response = await axiosConfig.put(`serviceauth/roles/${roleId}`, data, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async deleteRole(roleId) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');
      const response = await axiosConfig.delete(`serviceauth/roles/${roleId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async getRole(roleId) {
    try {
      const token = getAppToken();
      if (!token) throw new Error('Non authentifié');

      const response = await axiosConfig.get(`serviceauth/roles/${roleId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  }

};

export default roleService;