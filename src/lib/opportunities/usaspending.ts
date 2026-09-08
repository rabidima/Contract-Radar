// USASpending.gov's public award-search API — no key, no quota, and (unlike
// SAM.gov's opportunity search) real historical award data. Used to answer
// "who actually wins in our NAICS codes, all time" rather than just the
// slice of awards that happened to reappear in our own ~1-year sync window.
const ENDPOINT = "https://api.usaspending.gov/api/v2/search/spending_by_category/recipient/";

// BPA Call, Purchase Order, Delivery Order, Definitive Contract — the four
// procurement contract award types. Excludes grants, loans, direct payments.
const CONTRACT_AWARD_TYPE_CODES = ["A", "B", "C", "D"];

// Earliest date USASpending's search API accepts; older data requires their
// bulk-download endpoints instead, not needed here.
const DATA_START_DATE = "2007-10-01";

export interface RecipientAmount {
  name: string;
  uei: string | null;
  recipientId: string | null;
  amount: number;
}

interface SpendingByCategoryResponse {
  results: { name: string; uei: string | null; recipient_id: string | null; amount: number }[];
}

export async function fetchTopRecipientsForNaics(
  naicsCode: string,
  limit = 25,
): Promise<RecipientAmount[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filters: {
        naics_codes: [naicsCode],
        award_type_codes: CONTRACT_AWARD_TYPE_CODES,
        time_period: [{ start_date: DATA_START_DATE, end_date: new Date().toISOString().slice(0, 10) }],
      },
      category: "recipient",
      limit,
      page: 1,
    }),
  });
  if (!res.ok) {
    throw new Error(`USASpending.gov request failed (${res.status}) for NAICS ${naicsCode}`);
  }
  const data = (await res.json()) as SpendingByCategoryResponse;
  return data.results.map((r) => ({
    name: r.name,
    uei: r.uei,
    recipientId: r.recipient_id,
    amount: r.amount,
  }));
}
