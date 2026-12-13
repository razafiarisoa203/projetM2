import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useContext, useEffect } from "react";

// Auth SSO
import Callback from "../pages/Authentification/Callback";
import RegisterComplete from "../pages/Authentification/RegisterComplete";

// Pages principales
import HomePage from "../pages/HomePage";
import DashboardClient from "../pages/DashboardClient";
import PaymentsPage from "../pages/PaymentsPage";
import ProfilePage from "../pages/ProfilePage";
import SettingsPage from "../pages/SettingsPage";

// Alignement
import Allignement from "../pages/Allignement";
import AlignmentDetailsPage from "../pages/AlignmentDetailsPage";
import AlignmentListPage from "../pages/AlignmentListPage";

// Autres
import PermisConstruction from "../components/PermisConstruction";
import ConstructionListPage from "../pages/ConstructionListPage";
import ConstructionDetailsPage from '../pages/ConstructionDetailsPage';
import PermisRemblai from '../pages/PermisRemblai';
import PrescriptionUrbanisme from '../pages/PrescriptionUrbanisme';
import CarteToliara from '../pages/CarteToliara';

// Terrain
import TerrainListPage from '../pages/Terrain/TerrainListPage';
import TerrainDetailPage from '../pages/Terrain/TerrainDetailPage';
import TerrainAddManualPage from '../pages/Terrain/TerrainAddManualPage';
import TerrainAddByReferencePage from '../pages/Terrain/TerrainAddByReferencePage';

// Admin & Profile
import AdminDashboard from "../pages/Admin/AdminDashboard";
import AdminBdlu from "../role/admin/AdminBdlu";
import BdluCouches from "../role/admin/BdluCouches";
import BdluFiches from "../role/admin/BdluFiches";
import BdluActions from "../role/admin/BdluActions";
import AdminBdluServices from "../role/admin/AdminBdluServices";
import AdminRoute from "../components/auth/AdminRoute";
import GestionnaireProjet from "../role/gestionnaireprojet/GestionnaireProjet";
import GestionnaireProjetRoute from "../components/auth/GestionnaireProjetRoute";
import MaireDashboard from "../role/maire/MaireDashboard";
import SlcDashboard from "../role/slc/SlcDashboard";
import MaireRoute from "../components/auth/MaireRoute";
import SlcRoute from "../components/auth/SlcRoute";
import PartenaireRoute from "../components/auth/PartenaireRoute";
import MontageProjetRoute from "../components/auth/MontageProjetRoute";
import CitoyenRoute from "../components/auth/CitoyenRoute";
import PartenaireDashboard from "../role/partenaire/PartenaireDashboard";
import MontageProjetDashboard from "../role/montageprojet/MontageProjetDashboard";
import CitoyenDashboard from "../role/citoyen/CitoyenDashboard";
import UsersList from "../components/Users/UsersList";
import RoleManagement from "../pages/RoleAppli/Role";
import SuperAdminUsers from "../role/superadmin/SuperAdminUsers";
import SuperAdminRoles from "../role/superadmin/SuperAdminRoles";
import SuperAdminPermissions from "../role/superadmin/SuperAdminPermissions";
import SuperAdminAudit from "../role/superadmin/SuperAdminAudit";
import SuperAdminDashboard from "../role/superadmin/SuperAdminDashboard";
import AccessPending from "../pages/Authentification/AccessPending";

// Route protǸgǸe (vǸrifie le JWT via /serviceauth/auth/verify-token)
import PrivateRoute from "../components/auth/PrivateRoute";
import AuthenticatedRoute from "../components/auth/AuthenticatedRoute";
import ProfileRequiredRoute from "../components/auth/ProfileRequiredRoute";
import SuperAdminRoute from "../components/auth/SuperAdminRoute";
import { AuthContext } from "../context/AuthContext";
import { getProfileCompletion } from "../utils/profileUtils";

function ProfileVerificationLogger() {
  const { pathname } = useLocation();
  const { user } = useContext(AuthContext);

  useEffect(() => {
    const profileStatus = getProfileCompletion(user);

    console.info("[VǸrification profil]", {
      page: pathname,
      user_id: profileStatus.user_id,
      id_citizen: profileStatus.id_citizen,
      complete: profileStatus.complete,
      champs_manquants: profileStatus.missingFields,
    });
  }, [pathname, user]);

  return null;
}

function App() {
  return (
    <Router>
      <ProfileVerificationLogger />
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/callback" element={<Callback />} />
        <Route
          path="/register-complete"
          element={
            <AuthenticatedRoute>
              <RegisterComplete />
            </AuthenticatedRoute>
          }
        />
        <Route path="/permis" element={<PermisConstruction />} />

        {/* Acc?s en attente (connect? mais sans r?le) */}
        <Route
          path="/acces"
          element={
            <ProfileRequiredRoute>
              <AccessPending />
            </ProfileRequiredRoute>
          }
        />

        {/* Protected Routes */}
        <Route path="/dashboard" element={<Navigate to="/dashboard-client" replace />} />
        <Route
          path="/dashboard-client"
          element={
            <ProfileRequiredRoute>
              <DashboardClient />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/paiements"
          element={
            <ProfileRequiredRoute>
              <PaymentsPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/profil"
          element={
            <ProfileRequiredRoute>
              <ProfilePage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/utilisateurs"
          element={
            <ProfileRequiredRoute>
              <ProfilePage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/parametres"
          element={
            <ProfileRequiredRoute>
              <SettingsPage />
            </ProfileRequiredRoute>
          }
        />

        {/* Alignement */}
        <Route
          path="/alignement"
          element={
            <ProfileRequiredRoute>
              <Allignement />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/alignement-list"
          element={
            <ProfileRequiredRoute>
              <AlignmentListPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/alignment-details/:id"
          element={
            <ProfileRequiredRoute>
              <AlignmentDetailsPage />
            </ProfileRequiredRoute>
          }
        />

        <Route
          path="/prescription-urbanisme"
          element={
            <ProfileRequiredRoute>
              <PrescriptionUrbanisme />
            </ProfileRequiredRoute>
          }
        />

        {/* Carte Toliara 1 */}
        <Route
          path="/carte-toliara"
          element={
            <ProfileRequiredRoute>
              <CarteToliara />
            </ProfileRequiredRoute>
          }
        />

        {/* Permis */}
        <Route
          path="/permis-list"
          element={
            <ProfileRequiredRoute>
              <ConstructionListPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/permis-details/:id"
          element={
            <ProfileRequiredRoute>
              <ConstructionDetailsPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/permis-remblai"
          element={
            <ProfileRequiredRoute>
              <PermisRemblai />
            </ProfileRequiredRoute>
          }
        />

        {/* Terrain */}
        <Route
          path="/terrain"
          element={
            <ProfileRequiredRoute>
              <TerrainListPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/terrain/ajouter"
          element={
            <ProfileRequiredRoute>
              <TerrainAddManualPage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/terrain/ajouter-reference"
          element={
            <ProfileRequiredRoute>
              <TerrainAddByReferencePage />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/terrain/:id_terrain"
          element={
            <ProfileRequiredRoute>
              <TerrainDetailPage />
            </ProfileRequiredRoute>
          }
        />

        {/* Gestionnaire de projet */}
        <Route
          path="/gestionnaire-projet"
          element={
            <GestionnaireProjetRoute>
              <GestionnaireProjet />
            </GestionnaireProjetRoute>
          }
        />

        {/* Maire */}
        <Route
          path="/maire"
          element={
            <MaireRoute>
              <MaireDashboard />
            </MaireRoute>
          }
        />

        {/* SLC */}
        <Route
          path="/slc"
          element={
            <SlcRoute>
              <SlcDashboard />
            </SlcRoute>
          }
        />

        {/* Partenaire */}
        <Route
          path="/partenaire"
          element={
            <PartenaireRoute>
              <PartenaireDashboard />
            </PartenaireRoute>
          }
        />

        {/* Montage projet */}
        <Route
          path="/montage-projet"
          element={
            <MontageProjetRoute>
              <MontageProjetDashboard />
            </MontageProjetRoute>
          }
        />

        {/* Citoyen */}
        <Route
          path="/citoyen"
          element={
            <CitoyenRoute>
              <CitoyenDashboard />
            </CitoyenRoute>
          }
        />

        {/* Admin */}
        <Route path="/admin" element={<Navigate to="/admin/bdlu" replace />} />
        <Route
          path="/admin/bdlu"
          element={
            <AdminRoute>
              <AdminBdlu />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/bdlu/couches"
          element={
            <AdminRoute>
              <BdluCouches />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/bdlu/fiches-techniques"
          element={
            <AdminRoute>
              <BdluFiches />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/bdlu/actions-services"
          element={
            <AdminRoute>
              <BdluActions />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/bdlu/services"
          element={
            <AdminRoute>
              <AdminBdluServices />
            </AdminRoute>
          }
        />
        <Route
          path="/admin-dashboard"
          element={
            <ProfileRequiredRoute>
              <AdminDashboard />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProfileRequiredRoute>
              <UsersList />
            </ProfileRequiredRoute>
          }
        />
        <Route
          path="/RoleManagement"
          element={
            <ProfileRequiredRoute>
              <RoleManagement />
            </ProfileRequiredRoute>
          }
        />

        {/* Superadmin */}
        <Route path="/superadmin" element={<Navigate to="/superadmin/dashboard" replace />} />
        <Route
          path="/superadmin/dashboard"
          element={
            <SuperAdminRoute>
              <SuperAdminDashboard />
            </SuperAdminRoute>
          }
        />
        <Route
          path="/superadmin/utilisateurs"
          element={
            <SuperAdminRoute>
              <SuperAdminUsers />
            </SuperAdminRoute>
          }
        />
        <Route
          path="/superadmin/roles"
          element={
            <SuperAdminRoute>
              <SuperAdminRoles />
            </SuperAdminRoute>
          }
        />
        <Route
          path="/superadmin/permissions"
          element={
            <SuperAdminRoute>
              <SuperAdminPermissions />
            </SuperAdminRoute>
          }
        />
        <Route
          path="/superadmin/audit"
          element={
            <SuperAdminRoute>
              <SuperAdminAudit />
            </SuperAdminRoute>
          }
        />

        {/* Catch-all pour les routes inconnues */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
