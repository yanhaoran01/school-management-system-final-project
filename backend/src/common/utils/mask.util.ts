export function maskIdCard(value: string) {
  return value.replace(/^(.{4}).+(.{4})$/, '$1**********$2');
}

export function maskPhone(value: string) {
  return value.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2');
}

export function maskAddress(value: string) {
  if (value.length <= 8) return '********';
  return `${value.slice(0, 6)}********${value.slice(-2)}`;
}
