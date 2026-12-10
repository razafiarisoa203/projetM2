type Props = {
  title: string;
  description: string;
  note?: string;
};

export default function BdluPlaceholder({ title, description, note }: Props) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
      <div className="px-5 py-4 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      <div className="p-5">
        <p
          role="status"
          className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {note ??
            "L’écran est préparé, mais reste vide tant que l’API métier et les champs nécessaires ne sont pas définis."}
        </p>
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center text-sm text-slate-500">
          Aucune source de données n’est configurée.
        </div>
      </div>
    </div>
  );
}
