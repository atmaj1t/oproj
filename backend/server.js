import express from "express";
import multer from "multer";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import { parseVulnerabilities } from "./parser.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

app.use(cors());
app.use(express.json({ limit: '100mb' }));

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// Health check endpoint
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Analyze endpoint (handles OWASP and Manifest files)
app.post("/api/analyze", upload.fields([
    { name: 'owaspReport', maxCount: 1 },
    { name: 'dependencyManifest', maxCount: 1 }
]), async (req, res) => {
    try {
        const owaspFile = req.files['owaspReport'] ? req.files['owaspReport'][0] : null;

        if (!owaspFile) {
            return res.status(400).json({ error: "OWASP report is required" });
        }

        const htmlContent = owaspFile.buffer.toString("utf8");
        const results = await parseVulnerabilities(htmlContent);

        if (results.trueVulnerabilities.length === 0 && results.falsePositives.length === 0) {
            return res.status(400).json({ error: "No vulnerability data found. Ensure the HTML contains a table with id 'summaryTable'." });
        }

        res.json(results);
    } catch (error) {
        console.error("Analysis error:", error);
        res.status(500).json({ error: "Internal server error during analysis." });
    }
});

// AI Report Generation endpoint
app.post("/api/generate-report", async (req, res) => {
    try {
        const { trueVulnerabilities, falsePositives } = req.body;

        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ error: "GROQ_API_KEY is not configured." });
        }

        const prompt = `
            Act as a Senior Security Research Engineer. Analyze these OWASP Dependency-Check results and generate a premium, structured security report in Markdown format.
            
            Context:
            - True Vulnerabilities: ${trueVulnerabilities.length}
            - False Positives: ${falsePositives.length}
            
            Detailed Data:
            ${JSON.stringify({ trueVulnerabilities, falsePositives }, null, 2)}
            
            The report MUST include:
            1. # Executive Summary: High-level overview of the security posture.
            2. # Detailed Findings: Analysis of the most critical vulnerabilities.
            3. # Action Plan: Prioritized remediation steps (upgrades, replacements).
            4. # False Positive Analysis: Why certain findings were dismissed.
            
            DO NOT include any signatures, attributions, or "Prepared by" sections. Use professional, authoritative language.
        `;

        const completion = await groq.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.3-70b-versatile",
            temperature: 0.3,
        });

        res.json({ report: completion.choices[0].message.content });
    } catch (error) {
        console.error("Report generation error:", error);
        res.status(500).json({ error: "Failed to generate AI report." });
    }
});

// Recommendations endpoint (Legacy support / Specific row advice)
app.post("/api/recommendations", async (req, res) => {
    try {
        const { trueVulnerabilities, falsePositives } = req.body;
        const prompt = `
            Analyze these vulnerabilities and return a JSON array of remediation suggestions.
            Format: [{"dependency": "name", "parentPackage": "parent", "recommendation": "fix"}]
            
            Data: ${JSON.stringify({ trueVulnerabilities, falsePositives })}
            
            Return ONLY raw JSON.
        `;

        const completion = await groq.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.3-70b-versatile",
            response_format: { type: "json_object" },
        });

        const content = JSON.parse(completion.choices[0].message.content);
        res.json(content.recommendations || content);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch recommendations." });
    }
});

app.listen(port, () => {
    console.log(`Backend server running at http://localhost:${port}`);
});
