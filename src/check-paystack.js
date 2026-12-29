import { PaystackTestReadOnly } from './providers.js';
const reference=process.argv[2];
if(!reference) { console.error('Usage: npm run verify:paystack -- <test transaction reference>');process.exit(1); }
try { const p=new PaystackTestReadOnly(process.env.PAYSTACK_SECRET_KEY);console.log(JSON.stringify(await p.verify(reference),null,2)); }
catch(err){ console.error(err.message);process.exitCode=1; }
