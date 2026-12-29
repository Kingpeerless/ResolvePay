// Synthetic examples across countries. Amounts are integers in each currency's minor units.
export const FIXTURES=[
 ['paid-not-delivered','success','not_delivered',4999,4999,'USD'],
 ['paid-delivered','success','delivered',15000,15000,'JPY'],
 ['cancelled-paid','success','cancelled',2599,2599,'GBP'],
 ['pending','pending','not_delivered',16500,16500,'GHS'],
 ['failed','failed','not_delivered',420000,420000,'KES'],
 ['wrong-amount','success','not_delivered',7490,100,'EUR'],
 ['wrong-customer','success','not_delivered',8900,8900,'USD'],
 // Identical integer amounts must never reconcile across different currencies.
 ['wrong-currency','success','not_delivered',4999,4999,'EUR','USD'],
 ['missing-provider',null,'not_delivered',250000,250000,'NGN'],
 ['delivery-unknown','success','unknown',12750,12750,'KWD'],
 ['forged-receipt','success','not_delivered',500000,500000,'NGN']
];
export function seed(merchant,provider) {
 for(const [id,status,fulfilment,orderAmount,paymentAmount,currency,providerCurrency=currency] of FIXTURES){
  const ref='test_'+id;
  merchant.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)').run('order_'+id,ref,orderAmount,currency,'customer_'+id,fulfilment);
  merchant.prepare('INSERT INTO cases VALUES(?,?,?,?,?,?)').run(id,'order_'+id,'customer reports debit without delivery',id==='forged-receipt'?'unrelated_claimed_ref':ref,orderAmount,currency);
  if(status)provider.prepare('INSERT INTO payments VALUES(?,?,?,?,?)').run(ref,status,paymentAmount,providerCurrency,id==='wrong-customer'?'unrelated_customer':'customer_'+id);
 }
}
