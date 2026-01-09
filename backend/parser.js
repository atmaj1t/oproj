import { Parser } from "htmlparser2";

export const parseVulnerabilities = (htmlContent) => {
    return new Promise((resolve, reject) => {
        let inSummaryTable = false;
        let depth = 0;
        let inCell = false;
        let currentCellText = "";
        let currentRow = [];
        let currentRowClass = null;
        let headers = [];
        let isHeaderRowParsed = false;
        let vulnerableCells = [];

        const parser = new Parser(
            {
                onopentag(name, attrs) {
                    if (name === "table" && attrs.id === "summaryTable") {
                        inSummaryTable = true;
                        depth = 1;
                        return;
                    }

                    if (!inSummaryTable) return;
                    depth++;

                    if (name === "tr") {
                        currentRow = [];
                        currentRowClass = attrs.class ?? null;
                    }

                    if (name === "td" || name === "th") {
                        inCell = true;
                        currentCellText = "";
                    }
                },

                ontext(text) {
                    if (inCell) {
                        currentCellText += text;
                    }
                },

                onclosetag(name) {
                    if (!inSummaryTable) return;

                    if (name === "td" || name === "th") {
                        inCell = false;
                        currentRow.push(currentCellText.replace(/\s+/g, " ").trim());
                    }

                    if (name === "tr") {
                        if (!isHeaderRowParsed) {
                            headers = currentRow;
                            isHeaderRowParsed = true;
                        } else if (currentRowClass === " vulnerable") {
                            const rowData = {};
                            headers.forEach((header, index) => {
                                rowData[header] = currentRow[index] || "";
                            });
                            vulnerableCells.push(rowData);
                        }
                    }

                    depth--;
                    if (depth === 0) {
                        inSummaryTable = false;
                    }
                },
                onend() {
                    const processedData = categorizeVulnerabilities(vulnerableCells);
                    resolve(processedData);
                },
                onerror(err) {
                    reject(err);
                }
            },
            { decodeEntities: true }
        );

        parser.write(htmlContent);
        parser.end();
    });
};

const categorizeVulnerabilities = (rows) => {
    const trueVulnerabilities = [];
    const falsePositives = [];

    rows.forEach((row) => {
        // Mapping keys to match PRD requirements:
        // Dependency | Vulnerability IDs | Package | Highest Severity | CVE Count | Confidence | Evidence Count
        const mappedRow = {
            dependency: row["Dependency"] || "",
            vulnerabilityIds: row["Vulnerability IDs"] || "",
            package: row["Package"] || "",
            highestSeverity: row["Highest Severity"] || "",
            cveCount: parseInt(row["CVE Count"]) || 0,
            confidence: row["Confidence"] || "",
            evidenceCount: parseInt(row["Evidence Count"]) || 0,
        };

        if (mappedRow.vulnerabilityIds && mappedRow.vulnerabilityIds.trim() !== "") {
            trueVulnerabilities.push(mappedRow);
        } else {
            falsePositives.push(mappedRow);
        }
    });

    return { trueVulnerabilities, falsePositives };
};
