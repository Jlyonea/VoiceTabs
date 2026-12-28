export const MIN_PASSWORD_LENGTH = 8;
export const MAX_DISPLAY_NAME_LENGTH = 60;

export function validatePassword(password: string, confirmation: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password !== confirmation) {
    return 'A confirmação não confere com a senha.';
  }
  return null;
}

export function validateDisplayName(name: string): string | null {
  const value = name.trim();
  if (!value) {
    return 'Informe seu nome.';
  }
  if (value.length > MAX_DISPLAY_NAME_LENGTH) {
    return `O nome pode ter no máximo ${MAX_DISPLAY_NAME_LENGTH} caracteres.`;
  }
  return null;
}

/** Only relative paths inside the site are accepted as return URLs (avoids open redirects). */
export function safeReturnUrl(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return '/';
  }
  return value;
}
