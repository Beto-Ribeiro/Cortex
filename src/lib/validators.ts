export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateRequired(value: string, fieldName: string): string | undefined {
  if (!value.trim()) {
    return `${fieldName} é obrigatório.`;
  }
  return undefined;
}

export function validateMinLength(
  value: string,
  min: number,
  fieldName: string,
): string | undefined {
  if (value.trim().length < min) {
    return `${fieldName} deve ter pelo menos ${min} caracteres.`;
  }
  return undefined;
}

export function validatePositiveNumber(value: number, fieldName: string): string | undefined {
  if (!Number.isFinite(value) || value <= 0) {
    return `${fieldName} deve ser maior que zero.`;
  }
  return undefined;
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
