// components/PermisConst/validation.ts
export const REQUIRED_MESSAGE = 'Ce champ est obligatoire';

const isEmpty = (value) =>
  value === undefined || value === null || value.toString().trim() === '';

export const validateField = (name, value, field) => {
  // Champ obligatoire (texte, liste, choix, date…)
  if (field.required && isEmpty(value)) {
    return REQUIRED_MESSAGE;
  }
  if (isEmpty(value)) return null;

  if (field.type === 'email') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) return 'Format email invalide';
  }
  if (field.type === 'tel') {
    const telRegex = /^[\+]?[0-9\s\-\(\)]{10,}$/;
    if (!telRegex.test(value)) return 'Format téléphone invalide';
  }
  if (field.type === 'number') {
    if (isNaN(value)) {
      return 'Valeur numérique requise';
    }
    if (Number(value) < 0) {
      return 'La valeur doit être un nombre positif';
    }
  }

  // Noms : majuscules ET minuscules acceptées (ex. « rakoto jean », « RAKOTO Jean »).
  // Lettres (accents compris), espaces, tiret, apostrophe et point uniquement.
  if (name === 'nomProprietaire' || name === 'nomAuteur') {
    const raw = String(value).normalize('NFC').trim();
    if (/[0-9]/.test(raw)) {
      return 'Le nom ne doit pas contenir de chiffres';
    }
    if (!/^[\p{L}][\p{L}\s'’.\-]*$/u.test(raw)) {
      return 'Le nom ne doit contenir que des lettres';
    }
  }

  if (field.type === 'text' && field.pattern) {
    const regex = new RegExp(field.pattern);
    if (!regex.test(value)) {
      return field.title || 'Format texte invalide';
    }
  }

  return null;
};
