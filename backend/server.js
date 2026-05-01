import cors from "cors";
import express from "express";
import { buildSalesforcePayload } from "./lib/salesforcePayload.js";

const app = express();
const port = process.env.PORT || 3001;
const allowedOrigin = process.env.CORS_ORIGIN || "*";

const SALESFORCE_ENDPOINT =
  process.env.SALESFORCE_LEADGEN_URL ||
  "https://casagrandbuilderprivatelimited.my.salesforce-sites.com/services/apexrest/LeadGen";
const SALESFORCE_API_KEY =
  process.env.SALESFORCE_API_KEY || "3939204163726510";

app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/salesforce", async (req, res) => {
  let built;

  try {
    built = buildSalesforcePayload(req.body || {});
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Invalid request payload",
    });
  }

  try {
    const url = `${SALESFORCE_ENDPOINT}?APIKey=${SALESFORCE_API_KEY}`;
    const sfResponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(built.payload),
    });

    const responseText = await sfResponse.text();

    if (!sfResponse.ok) {
      console.error(
        "[salesforce] Lead push failed:",
        sfResponse.status,
        sfResponse.statusText,
        responseText,
      );
      return res.status(502).json({
        success: false,
        message: "Salesforce rejected the lead. Please try again.",
      });
    }

    return res.json({
      success: true,
      message: "Lead successfully pushed to CRM",
      ...built.meta,
    });
  } catch (error) {
    console.error("[salesforce] API Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

app.listen(port, () => {
  console.log(`Salesforce backend listening on port ${port}`);
});
