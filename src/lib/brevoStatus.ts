// Public status codes only. Raw provider responses and account details stay on the server.
export const brevoStatusText = {
  connected: 'Brevo hesap bağlantısı doğrulandı. Bu kontrol e-posta göndermez.',
  missing_key: 'Brevo API anahtarı tanımlı değil.',
  invalid_key: 'Brevo kayıtlı API anahtarını tanımıyor. Brevo hesabındaki etkin API anahtarını sunucu ayarlarında güncelleyin.',
  ip_blocked: 'Brevo bu sunucunun çıkış IP adresine izin vermiyor. Brevo güvenlik ayarlarında yalnızca doğrulanmış sunucu adresine izin verin.',
  auth_rejected: 'Brevo kimlik doğrulamasını reddetti (HTTP 401). API anahtarını ve izin verilen sunucu IP adreslerini kontrol edin.',
  access_denied: 'Brevo hesap bilgilerine erişime izin vermedi. Gönderim yetkisi bu kontrolle doğrulanamadı.',
  unavailable: 'Brevo hesap bağlantısı şu anda doğrulanamadı.',
} as const
export type BrevoStatus = keyof typeof brevoStatusText
export const blocksDelivery = (code: BrevoStatus) => ['missing_key','invalid_key','ip_blocked','auth_rejected'].includes(code)
