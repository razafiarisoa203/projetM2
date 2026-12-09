const ORG_NAME = "Service d'Urbanisme";

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);

export const formatToday = () => new Date().toLocaleDateString('fr-FR');

export const getTerrainReference = (result, fallback) => {
  const data = result?.data ?? result;
  return data?.id_terrain || fallback || null;
};

export const buildConfirmationEmail = ({
  reference,
  region,
  district,
  commune,
  fokontany,
  surface,
  status_terrain,
  date = formatToday(),
}) => {
  const display = (value) => {
    const text = String(value ?? '').trim();
    return text ? escapeHtml(text) : '—';
  };

  const details = [
    ['Référence du terrain', reference],
    ['Région', region],
    ['District', district],
    ['Commune', commune],
    ['Fokontany', fokontany],
    ['Superficie (m²)', surface],
    ['Statut du terrain', status_terrain],
    ["Date d'enregistrement", date],
  ]
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;color:#555;">${label}</td><td style="padding:8px 12px;border-bottom:1px solid #eee;color:#222;font-weight:600;">${display(value)}</td></tr>`
    )
    .join('');

  const body = `
<div style="background:#f4f4f4;padding:24px 0;font-family:Arial,Helvetica,sans-serif;">
  <table align="center" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;max-width:100%;">
    <tr>
      <td style="padding:24px 32px 8px;text-align:center;font-size:18px;font-weight:bold;color:#222;">
        ${ORG_NAME}
      </td>
    </tr>
    <tr>
      <td style="padding:8px 32px 16px;font-size:14px;line-height:1.6;color:#222;">
        <p style="margin:0 0 12px;">
          Nous vous informons que le terrain n°<strong>${display(reference)}</strong> a été enregistré avec succès en date du ${display(date)}.
        </p>
        <p style="margin:0 0 12px;">
          Izahay dia mampahafantatra anao fa ny tany laharana faha-<strong>${display(reference)}</strong> dia voasoratra soa ny ${display(date)}.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:0 32px 24px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
          ${details}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:0 32px 24px;font-size:14px;color:#222;">
        <p style="margin:0;">L'équipe ${ORG_NAME}</p>
      </td>
    </tr>
  </table>
</div>`;

  return {
    subject: `Enregistrement du terrain ${reference ?? ''}`.trim(),
    body,
  };
};
