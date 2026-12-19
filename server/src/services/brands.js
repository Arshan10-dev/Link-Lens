// Commonly impersonated brands. `domains` are registrable domains the brand really uses.
// anyCcTld: the brand uses its own name under many country TLDs (amazon.in, google.de ...).
export const BRANDS = [
  { name: 'paypal', domains: ['paypal.com', 'paypal.me'] },
  { name: 'microsoft', domains: ['microsoft.com', 'live.com', 'office.com', 'microsoftonline.com', 'outlook.com', 'office365.com', 'windows.com', 'azure.com', 'sharepoint.com'] },
  { name: 'apple', domains: ['apple.com', 'icloud.com'] },
  { name: 'google', domains: ['google.com', 'gmail.com', 'youtube.com', 'goo.gl', 'googleapis.com'], anyCcTld: true },
  { name: 'amazon', domains: ['amazon.com', 'amazonaws.com', 'amazon.jobs'], anyCcTld: true },
  { name: 'netflix', domains: ['netflix.com'] },
  { name: 'facebook', domains: ['facebook.com', 'fb.com', 'meta.com'] },
  { name: 'instagram', domains: ['instagram.com'] },
  { name: 'whatsapp', domains: ['whatsapp.com', 'whatsapp.net'] },
  { name: 'linkedin', domains: ['linkedin.com'] },
  { name: 'dropbox', domains: ['dropbox.com'] },
  { name: 'docusign', domains: ['docusign.com', 'docusign.net'] },
  { name: 'adobe', domains: ['adobe.com'] },
  { name: 'dhl', domains: ['dhl.com'], anyCcTld: true },
  { name: 'fedex', domains: ['fedex.com'] },
  { name: 'usps', domains: ['usps.com'] },
  { name: 'chase', domains: ['chase.com'] },
  { name: 'wellsfargo', domains: ['wellsfargo.com'] },
  { name: 'bankofamerica', domains: ['bankofamerica.com'] },
  { name: 'hdfcbank', domains: ['hdfcbank.com'] },
  { name: 'icicibank', domains: ['icicibank.com'] },
  { name: 'sbi', domains: ['sbi.co.in', 'onlinesbi.sbi', 'onlinesbi.com'] },
  { name: 'paytm', domains: ['paytm.com'] },
  { name: 'phonepe', domains: ['phonepe.com'] },
  { name: 'coinbase', domains: ['coinbase.com'] },
  { name: 'binance', domains: ['binance.com'] },
  { name: 'steam', domains: ['steampowered.com', 'steamcommunity.com'] },
];

export function isLegitForBrand(brand, registrable, publicSuffix) {
  if (!registrable) return false;
  if (brand.domains.includes(registrable)) return true;
  if (brand.anyCcTld && registrable === `${brand.name}.${publicSuffix}` && /^(com?\.[a-z]{2}|[a-z]{2})$/.test(publicSuffix || '')) return true;
  return false;
}
