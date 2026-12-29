#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -e .env.integrations ]]; then echo 'A local config already exists. Edit .env.integrations in your local editor; no overwrite performed.' >&2; exit 1; fi
umask 077
read -rsp 'Future AGI API key (Enter to skip): ' fi_api; echo
read -rsp 'Future AGI SECRET key (Enter to skip): ' fi_secret; echo
read -rsp 'Paystack TEST secret key (sk_test_...; Enter to skip): ' paystack; echo
if [[ -n "$paystack" && ! "$paystack" =~ ^sk_test_[A-Za-z0-9_-]+$ ]]; then echo 'Only Paystack test keys accepted.' >&2; exit 1; fi
if [[ -n "$fi_api" && -z "$fi_secret" || -z "$fi_api" && -n "$fi_secret" ]]; then echo 'Provide both Future AGI keys or neither.' >&2; exit 1; fi
reference=''; customer=''; amount=''; currency=NGN; fulfillment=not_delivered
if [[ -n "$paystack" ]]; then
 read -rp 'Owned Paystack TEST transaction reference (Enter to leave unbound): ' reference
 if [[ -n "$reference" ]]; then
  read -rp 'Expected test customer code (CUS_... recorded for this order): ' customer
  read -rp 'Expected order amount (integer minor units; e.g. 100000 = NGN 1000): ' amount
  read -rp 'Expected currency (ISO code): ' currency
  if [[ ! "$reference" =~ ^[A-Za-z0-9._-]{1,150}$ || ! "$customer" =~ ^CUS_[A-Za-z0-9_-]{1,120}$ || ! "$amount" =~ ^[0-9]+$ || ! "$currency" =~ ^[A-Z]{3}$ ]]; then echo 'Invalid test order fields.' >&2; exit 1; fi
 fi
fi
# Treat keys as opaque strings but require safe dotenv syntax. No execution or shell expansion.
for x in "$fi_api" "$fi_secret"; do if [[ "$x" =~ [^A-Za-z0-9_.=:/+@-] ]]; then echo 'Key contains unsupported characters; edit .env.integrations.example locally instead.' >&2; exit 1; fi; done
( set -o noclobber; printf 'FI_API_KEY="%s"\nFI_SECRET_KEY="%s"\nPAYSTACK_SECRET_KEY="%s"\nPAYSTACK_TEST_REFERENCE="%s"\nPAYSTACK_EXPECTED_CUSTOMER="%s"\nPAYSTACK_EXPECTED_AMOUNT_MINOR="%s"\nPAYSTACK_EXPECTED_CURRENCY="%s"\nPAYSTACK_EXPECTED_FULFILLMENT="%s"\n' "$fi_api" "$fi_secret" "$paystack" "$reference" "$customer" "$amount" "$currency" "$fulfillment" > .env.integrations )
printf 'Saved .env.integrations with private permissions. Never upload it. Run npm run serve:integrated, npm run trace:cloud or npm run paystack:check as applicable.\n'
