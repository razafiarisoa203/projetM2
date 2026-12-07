/** Incrémente un identifiant numérique sans le convertir en nombre. */
export const incrementStringId = (value: string): string => {
  const trailingDigits = /(\d+)$/.exec(value);

  if (!trailingDigits) return `${value}-1`;

  const prefix = value.slice(0, value.length - trailingDigits[1].length);
  const digits = trailingDigits[1].split("");
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    if (digits[index] !== "9") {
      digits[index] = String.fromCharCode(digits[index].charCodeAt(0) + 1);
      return prefix + digits.join("");
    }
    digits[index] = "0";
  }

  return `${prefix}1${digits.join("")}`;
};

/** Retourne le prochain numéro après le plus grand préfixe numérique connu. */
export const nextSequentialStringId = (values: readonly string[]): string => {
  let maxDigits = "0";

  for (const value of values) {
    const match = /^(\d+)/.exec(value);
    if (!match) continue;

    const candidate = match[1].replace(/^0+(?=\d)/, "");
    if (
      candidate.length > maxDigits.length ||
      (candidate.length === maxDigits.length && candidate > maxDigits)
    ) {
      maxDigits = candidate;
    }
  }

  return incrementStringId(maxDigits);
};
