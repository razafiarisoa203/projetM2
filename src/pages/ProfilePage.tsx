import axios from "axios";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  UserRound,
} from "lucide-react";
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import HeaderDashboard from "../components/HeaderDashboard";
import Sidebar from "../components/Sidebar";
import { authService } from "../services/api/authService";
import { citoyenService } from "../services/api/citoyenService";
import { buildCitizenPhotoUrl } from "../utils/urlHelper";

type UserProfile = Record<string, any> & {
  citizen?: Record<string, any> | null;
};

const getApiMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === "object") {
      const body = data as Record<string, unknown>;
      const nestedError =
        body.error && typeof body.error === "object"
          ? (body.error as Record<string, unknown>)
          : null;
      if (typeof nestedError?.message === "string") return nestedError.message;
      if (typeof body.message === "string") return body.message;
    }
  }
  return error instanceof Error ? error.message : "Une erreur est survenue.";
};

const getInitials = (firstName: string, lastName: string) =>
  `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() || "U";

const ProfilePage = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await authService.getUserProfile();
      if (!result) throw new Error("Impossible de récupérer le profil connecté.");
      const citizen = result.citizen || {};
      setProfile(result);
      setEmail(result.user_email || result.email || "");
      setPhone(result.user_phone || result.phone || "");
      setAddress(citizen.citizen_adress || "");
      setPhoto(null);
      setPhotoPreview("");
    } catch (loadError) {
      console.error("Erreur de chargement du profil :", loadError);
      setError(getApiMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!photo) return;
    const objectUrl = URL.createObjectURL(photo);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const citizen = profile?.citizen || {};
  const firstName = citizen.citizen_name || "";
  const lastName = citizen.citizen_lastname || "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || profile?.user_pseudo || "Utilisateur";
  const currentPhoto = useMemo(
    () => photoPreview || buildCitizenPhotoUrl(citizen.citizen_photo),
    [photoPreview, citizen.citizen_photo]
  );
  const citizenId = profile?.id_citizen || citizen.id_citizen;

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] || null;
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      setError("Choisissez un fichier image valide.");
      event.target.value = "";
      return;
    }
    setError("");
    setPhoto(selected);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("L'adresse e-mail est obligatoire.");
      return;
    }
    if (photo && !citizenId) {
      setError("Impossible d'identifier le profil citoyen pour mettre à jour la photo.");
      return;
    }

    setSaving(true);
    try {
      await authService.updateUser({
        user_email: email.trim(),
        user_phone: phone.trim(),
      });

      const addressChanged = address.trim() !== String(citizen.citizen_adress || "").trim();
      if (citizenId && (addressChanged || photo)) {
        const citizenForm = new FormData();
        if (addressChanged) citizenForm.append("citizen_adress", address.trim());
        if (photo) citizenForm.append("citizen_photo", photo);
        await citoyenService.updateCitizen(citizenId, citizenForm);
      }

      await loadProfile();
      setSuccess("Votre profil a été mis à jour.");
    } catch (saveError) {
      console.error("Erreur de mise à jour du profil :", saveError);
      setError(getApiMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((open) => !open);
  };

  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={toggleSidebar}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        />
      )}
      <div className="lg:ml-65 flex-1 flex flex-col overflow-hidden">
        <HeaderDashboard
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          isMobile={isMobile}
        />
        <main className="flex-1 overflow-y-auto p-0 mt-25">
          <div className="bg-green-50 dark:bg-gray-900 p-6 mb-8 -mt-6">
            <div className="ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Mon profil
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Consultez et mettez à jour les coordonnées de votre compte.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 px-4 sm:px-8 lg:px-20">
            {error && (
              <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 p-4 text-sm text-red-800 dark:text-red-300">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-900/20 p-4 text-sm text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {loading ? (
              <div className="flex justify-center py-24 text-gray-500 dark:text-gray-400">
                <span className="inline-flex items-center gap-2">
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                  Chargement du profil…
                </span>
              </div>
            ) : profile ? (
              <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
                <section className="rounded-2xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div className="relative h-24 w-24 shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center overflow-hidden ring-4 ring-white dark:ring-gray-700 shadow">
                      {currentPhoto ? (
                        <img src={currentPhoto} alt={`Photo de ${fullName}`} className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-2xl font-semibold text-emerald-700 dark:text-emerald-300">
                          {getInitials(firstName, lastName)}
                        </span>
                      )}
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{fullName}</h2>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        {profile.appUserRoles?.find((item: any) => item?.role?.application?.app_slug === (import.meta.env.VITE_APP_ID || "urbanisme-frontend"))?.role?.role_name ||
                          profile.appUserRoles?.[0]?.role?.role_name ||
                          "Utilisateur"}
                      </p>
                      <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-600 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700">
                        <Camera className="h-4 w-4" />
                        Modifier la photo
                        <input type="file" accept="image/*" onChange={handlePhotoChange} className="sr-only" />
                      </label>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-semibold text-gray-900 dark:text-white">Informations personnelles</h2>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="profile-first-name" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Prénom(s)</label>
                      <div className="relative">
                        <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input id="profile-first-name" value={firstName || "Non renseigné"} readOnly className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 py-2.5 pl-10 pr-3 text-sm text-gray-600 dark:text-gray-300" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="profile-last-name" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Nom</label>
                      <div className="relative">
                        <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input id="profile-last-name" value={lastName || "Non renseigné"} readOnly className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 py-2.5 pl-10 pr-3 text-sm text-gray-600 dark:text-gray-300" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Adresse e-mail</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input id="profile-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-2.5 pl-10 pr-3 text-sm text-gray-900 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Téléphone</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input id="profile-phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Ajouter un numéro de téléphone" className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-2.5 pl-10 pr-3 text-sm text-gray-900 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="profile-address" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Adresse</label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <input id="profile-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Ajouter une adresse" className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-2.5 pl-10 pr-3 text-sm text-gray-900 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20" />
                      </div>
                    </div>
                  </div>
                </section>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                  <button type="button" onClick={loadProfile} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-5 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
                    <RefreshCw className="h-4 w-4" />
                    Annuler
                  </button>
                  <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#269745] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1e7a38] disabled:opacity-60">
                    {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Enregistrement…" : "Enregistrer les modifications"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mx-auto max-w-xl rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 text-center">
                <AlertCircle className="mx-auto h-8 w-8 text-amber-500" />
                <p className="mt-3 font-semibold text-gray-900 dark:text-white">Profil indisponible</p>
                <button type="button" onClick={loadProfile} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
                  <RefreshCw className="h-4 w-4" />
                  Réessayer
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ProfilePage;
