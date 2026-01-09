import fs from "fs";
import { Parser } from "htmlparser2";

let inSummaryTable = false;
let depth = 0;

let inCell = false;
let currentCellText = "";

let currentRow = [];
let currentRowClass = null;

let headers = [];               // <-- column definitions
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
        // First row → column definitions
        if (!isHeaderRowParsed) {
          headers = currentRow;
          isHeaderRowParsed = true;
        }
        // Only vulnerable rows
        else if (currentRowClass === " vulnerable") {
          const structuredRow = currentRow.map((value, index) => ({
            value,
            definition: headers[index] ?? null
          }));
          vulnerableCells.push(structuredRow);
        }
      }

      depth--;
      if (depth === 0) {
        parser.end();
        inSummaryTable = false;
      }
    }
  },
  { decodeEntities: true }
);

// Stream HTML file
const stream = fs.createReadStream("test3.html", { encoding: "utf8" });

stream.on("data", chunk => parser.write(chunk));

stream.on("end", () => {
  parser.end();

  const output = {
    tableId: "summaryTable",
    vulnerableCells
  };

  fs.writeFileSync(
    "summaryTable.json",
    JSON.stringify(output, null, 2),
    "utf8"
  );

  console.log("✅ summaryTable.json created (cell definitions included)");
});

stream.on("error", err => {
  console.error("File read error:", err);
});
