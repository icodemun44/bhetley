import type { EsewaFormFields } from "@nepchat/client";

export function redirectToEsewa(form: EsewaFormFields): void {
  const htmlForm = document.createElement("form");
  htmlForm.method = "POST";
  htmlForm.action = form.formUrl;
  htmlForm.style.display = "none";

  const fields: Record<string, string> = {
    amount: String(form.amount),
    tax_amount: String(form.taxAmount),
    total_amount: String(form.totalAmount),
    transaction_uuid: form.transactionUuid,
    product_code: form.productCode,
    product_service_charge: String(form.productServiceCharge),
    product_delivery_charge: String(form.productDeliveryCharge),
    success_url: form.successUrl,
    failure_url: form.failureUrl,
    signed_field_names: form.signedFieldNames,
    signature: form.signature,
  };

  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    htmlForm.appendChild(input);
  }

  document.body.appendChild(htmlForm);
  htmlForm.submit();
}
