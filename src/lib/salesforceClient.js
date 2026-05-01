import { getLeadApiUrl } from "@/lib/leadApi";

export async function submitSalesforceLead(body) {
  const response = await fetch(getLeadApiUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response from lead API");
  }

  if (!response.ok) {
    throw new Error(result.message || "Lead submission failed");
  }

  return result;
}
