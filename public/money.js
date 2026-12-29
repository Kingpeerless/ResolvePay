// Explicit minor-unit rules for the demo. No exchange-rate conversion or floating-point money arithmetic.
export const CURRENCY_MINOR_DIGITS=Object.freeze({NGN:2,USD:2,GBP:2,EUR:2,GHS:2,KES:2,JPY:0,KWD:3});
export const SUPPORTED_CURRENCIES=Object.freeze(Object.keys(CURRENCY_MINOR_DIGITS));
export function validCurrency(currency){return typeof currency==='string'&&Object.hasOwn(CURRENCY_MINOR_DIGITS,currency);}
export function validMinorAmount(amount){return Number.isSafeInteger(amount)&&amount>0;}
export function formatMoney(amount,currency){
 if(!validCurrency(currency))return 'Currency unavailable';
 if(!Number.isSafeInteger(amount)||amount<0)return 'Amount unavailable';
 const digits=CURRENCY_MINOR_DIGITS[currency], divisor=10n**BigInt(digits), value=BigInt(amount);
 const major=new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(value/divisor);
 const fraction=digits?'.'+String(value%divisor).padStart(digits,'0'):'';
 return `${currency} ${major}${fraction}`;
}
