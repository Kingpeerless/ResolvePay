import {validCurrency,validMinorAmount} from '../public/money.js';
export const TEST_CASE_ID='paystack-test';
const shape={reference:/^[A-Za-z0-9._-]{1,150}$/,customer:/^CUS_[A-Za-z0-9_-]{1,120}$/};
// The user declares the expected test order independently of provider responses. This is never a live order.
export function parseTestConfig(env=process.env){
 if(!env.PAYSTACK_TEST_REFERENCE)return null;
 const key=env.PAYSTACK_SECRET_KEY,reference=env.PAYSTACK_TEST_REFERENCE,customer=env.PAYSTACK_EXPECTED_CUSTOMER,amount=Number(env.PAYSTACK_EXPECTED_AMOUNT_MINOR),currency=env.PAYSTACK_EXPECTED_CURRENCY,fulfillment=env.PAYSTACK_EXPECTED_FULFILLMENT??'not_delivered';
 if(!/^sk_test_[A-Za-z0-9_-]+$/.test(key??''))throw new Error('Set a Paystack TEST key (sk_test_...) locally, never a live key');
 if(!shape.reference.test(reference)||!shape.customer.test(customer??'')||!/^\d+$/.test(env.PAYSTACK_EXPECTED_AMOUNT_MINOR??'')||!validMinorAmount(amount)||!validCurrency(currency)||!['not_delivered','cancelled','delivered','unknown'].includes(fulfillment))throw new Error('Supply an independent expected test reference, customer code, amount (integer minor units), currency and delivery state');
 return {key,reference,customer,amount,currency,fulfillment};
}
export function seedTestOrder(db,order){
 const exists=db.prepare('SELECT * FROM orders WHERE id=?').get('order_'+TEST_CASE_ID);
 if(exists){if(['reference','customer','amount','currency','fulfillment'].some(k=>exists[k]!==order[k]))throw new Error('Local test order changed; use a new demo database');return;}
 db.prepare('INSERT INTO orders(id,reference,amount,currency,customer,fulfillment) VALUES(?,?,?,?,?,?)').run('order_'+TEST_CASE_ID,order.reference,order.amount,order.currency,order.customer,order.fulfillment);
 db.prepare('INSERT INTO cases VALUES(?,?,?,?,?,?)').run(TEST_CASE_ID,'order_'+TEST_CASE_ID,'Explicitly bound Paystack test transaction',order.reference,order.amount,order.currency);
}
