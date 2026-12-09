import React from "react";
import { ShieldAlert, LogOut, RefreshCw } from "lucide-react";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { logout as ssoLogout } from "../../utils/logout";

export default function AccessPending() {
  const auth = useContext(AuthContext) as any;
  const user = auth?.user;
  const email = user?.user_email || user?.email || "";

  const handleRefresh = async () => {
    try {
      await auth?.refreshUser?.();
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  const handleLogout = async () => {
    try { await ssoLogout(); } catch { window.location.href = "/"; }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="mt-5 text-xl font-semibold text-slate-900">Accès en attente d'activation</h1>
        <p className="mt-2 text-sm text-slate-600">
          Votre compte {email ? <span className="font-medium text-slate-800">{email}</span> : ""} est connecté, mais aucun rôle ne lui est encore assigné pour cette application.
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Contactez un administrateur pour qu'il vous attribue un rôle, puis réessayez.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <button onClick={handleRefresh} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
            <RefreshCw className="w-4 h-4" /> Vérifier à nouveau
          </button>
          <button onClick={handleLogout} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">
            <LogOut className="w-4 h-4" /> Se déconnecter
          </button>
        </div>
      </div>
    </div>
  );
}

