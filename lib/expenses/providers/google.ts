import "server-only";

import { envValue, ExpenseReadError, isRecord, readAmount, requestProviderJson } from "@/lib/expenses/http";
import { firstDay, googleDaysNeeded } from "@/lib/expenses/months";
import type { ExpenseReader } from "@/lib/expenses/types";

// Google trusts this project's Production identity token from Vercel, so there is no key to store or leak
// (https://vercel.com/docs/oidc/gcp). The account it becomes can read the billing export and nothing else.
const BIGQUERY_SCOPE = "https://www.googleapis.com/auth/bigquery";
/** The query fails, uncharged, if it would scan more than this. */
const MAX_BYTES_BILLED = String(1024 ** 3);
/** project.dataset.table; it goes into the SQL text, because a table name can't be a parameter. */
const TABLE_NAME = /^[a-z][a-z0-9-]{4,28}[a-z0-9]\.[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/;

/**
 * Cost after credits, per project. Tax and rounding come as their own rows with no project. A currency other than
 * dollars makes the amount null, which fails the read. The partition limit keeps the scan small; it has no upper end
 * because rows for a month can be loaded well after it. `days_in` counts the days with any use, whatever month they were
 * billed in: Google fills the table in over days, and a part-filled month looks like a cheap one.
 */
export const billingExportSql = (table: string): string => `
SELECT project.id AS project_id, cost_type,
  IF(LOGICAL_AND(currency = 'USD'),
    CAST(SUM(CAST(cost AS NUMERIC))
      + SUM(IFNULL((SELECT SUM(CAST(c.amount AS NUMERIC)) FROM UNNEST(credits) c), 0)) AS STRING),
    NULL) AS net,
  (SELECT COUNT(DISTINCT DATE(usage_start_time, 'America/Los_Angeles'))
    FROM \`${table}\`
    WHERE _PARTITIONTIME >= TIMESTAMP_SUB(TIMESTAMP(@month_start), INTERVAL 3 DAY)
      AND DATE(usage_start_time, 'America/Los_Angeles') BETWEEN @month_start AND @days_to) AS days_in
FROM \`${table}\`
WHERE invoice.month = @month
  AND _PARTITIONTIME >= TIMESTAMP_SUB(TIMESTAMP(@month_start), INTERVAL 3 DAY)
GROUP BY project_id, cost_type`;

const postJson = (url: string, body: unknown, accessToken?: string): Promise<unknown> =>
  requestProviderJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(body),
  });

const stringField = (reply: unknown, field: string): string => {
  const value = isRecord(reply) ? reply[field] : null;
  if (typeof value !== "string" || !value) throw new ExpenseReadError("Sign-in failed");
  return value;
};

/** Swaps the Vercel token for a short-lived Google one, then becomes the read-only service account. */
const getAccessToken = async (oidcToken: string, provider: string, serviceAccount: string): Promise<string> => {
  const federated = await postJson("https://sts.googleapis.com/v1/token", {
    grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
    requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
    subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
    subjectToken: oidcToken,
    audience: `//iam.googleapis.com/${provider}`,
    scope: "https://www.googleapis.com/auth/cloud-platform",
  });
  const impersonated = await postJson(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(serviceAccount)}:generateAccessToken`,
    { scope: [BIGQUERY_SCOPE], lifetime: "600s" },
    stringField(federated, "access_token"),
  );
  return stringField(impersonated, "accessToken");
};

/** BigQuery sends rows as unnamed cells in the order of `schema.fields`. */
const readRows = (reply: unknown): Record<string, unknown>[] => {
  if (!isRecord(reply)) throw new ExpenseReadError("Unreadable reply");
  if (reply.jobComplete !== true) throw new ExpenseReadError("Too slow");
  if (reply.pageToken) throw new ExpenseReadError("Too many rows");
  const fields = isRecord(reply.schema) && Array.isArray(reply.schema.fields) ? reply.schema.fields : null;
  if (!fields) throw new ExpenseReadError("Unreadable reply");
  const rows = reply.rows ?? [];
  if (!Array.isArray(rows)) throw new ExpenseReadError("Unreadable reply");
  return rows.map((row: unknown) => {
    if (!isRecord(row) || !Array.isArray(row.f)) throw new ExpenseReadError("Unreadable reply");
    const cells = row.f as unknown[];
    return Object.fromEntries(
      fields.map((field: unknown, index) => {
        const cell = cells[index];
        return [isRecord(field) ? String(field.name) : "", isRecord(cell) ? cell.v : null];
      }),
    );
  });
};

/** `oidcToken` is the request's `x-vercel-oidc-token` header; Vercel sets it, and only on Vercel. */
export const createGoogleReader = (oidcToken: string | null): ExpenseReader => {
  const table = envValue("GCP_BILLING_TABLE");
  const provider = envValue("GCP_WORKLOAD_IDENTITY_PROVIDER");
  const serviceAccount = envValue("GCP_BILLING_SERVICE_ACCOUNT");

  return {
    isConfigured: () => Boolean(oidcToken && table && provider && serviceAccount),
    read: async (month, now) => {
      if (!TABLE_NAME.test(table)) throw new ExpenseReadError("Bad table name");
      const accessToken = await getAccessToken(oidcToken ?? "", provider, serviceAccount);
      const parameter = (name: string, type: string, value: string) => ({
        name,
        parameterType: { type },
        parameterValue: { value },
      });
      const needed = googleDaysNeeded(month, now);
      const reply = await postJson(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${table.split(".")[0]}/queries`,
        {
          query: billingExportSql(table),
          useLegacySql: false,
          location: "US",
          timeoutMs: 25_000,
          maximumBytesBilled: MAX_BYTES_BILLED,
          parameterMode: "NAMED",
          queryParameters: [
            parameter("month", "STRING", month.replace("-", "")),
            parameter("month_start", "DATE", firstDay(month)),
            parameter("days_to", "DATE", needed.to),
          ],
        },
        accessToken,
      );
      const rows = readRows(reply);
      // The export has no delivery promise, so no rows means not delivered, not free.
      if (rows.length === 0) throw new ExpenseReadError("No data");
      if (readAmount(rows[0].days_in) < needed.count) throw new ExpenseReadError("Days missing");
      return rows.map((row) => ({
        key: typeof row.project_id === "string" && row.project_id ? row.project_id : null,
        service: null,
        amount: readAmount(row.net),
      }));
    },
  };
};
