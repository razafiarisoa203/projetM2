import AdminLayout from "./AdminLayout";
import BdluPlaceholder from "./BdluPlaceholder";

export default function BdluActions() {
  return (
    <AdminLayout title="Actions des services">
      <BdluPlaceholder
        title="Suivi des actions"
        description="Historique des actions réalisées par les différents services."
        note="L’historique sera affiché lorsque l’API de suivi des actions sera fournie. Aucune donnée de démonstration n’est présentée."
      />
    </AdminLayout>
  );
}
