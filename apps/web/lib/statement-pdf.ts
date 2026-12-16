export type StatementTable = {
  heading?: string;
  columns: string[];
  rows: string[][];
  /** Column indexes holding money, aligned to the right. */
  amountColumns: number[];
};

export type Statement = {
  fileName: string;
  title: string;
  subtitle: string;
  highlights: string[];
  tables: StatementTable[];
};

const MARGIN = 14;
const LINE_HEIGHT = 6;
/** The only column allowed to wrap: it holds the free text of each row. */
const TEXT_COLUMN = 1;

async function renderStatementPdf(statement: Statement) {
  // Loaded on demand so the PDF libraries stay out of the page bundle.
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF();
  let y = 18;

  const writeLine = (text: string, size: number, style: "normal" | "bold") => {
    doc.setFontSize(size);
    doc.setFont("helvetica", style);
    doc.text(text, MARGIN, y);
    y += LINE_HEIGHT;
  };

  writeLine(statement.title, 16, "bold");
  writeLine(statement.subtitle, 10, "normal");
  y += 2;
  for (const highlight of statement.highlights) {
    writeLine(highlight, 12, "bold");
  }

  for (const table of statement.tables) {
    y += 4;
    if (table.heading) writeLine(table.heading, 11, "bold");
    autoTable(doc, {
      startY: y - 2,
      margin: { left: MARGIN, right: MARGIN },
      head: [table.columns],
      body: table.rows,
      theme: "striped",
      rowPageBreak: "avoid",
      headStyles: { fillColor: [40, 40, 40] },
      didParseCell: ({ cell, column }) => {
        // Without this, a long link in the text squeezes dates and amounts.
        if (column.index !== TEXT_COLUMN) cell.styles.cellWidth = "wrap";
        if (table.amountColumns.includes(column.index)) {
          cell.styles.halign = "right";
        }
      },
      didDrawPage: ({ cursor }) => {
        if (cursor) y = cursor.y;
      },
    });
    y += LINE_HEIGHT;
  }

  return new File([doc.output("blob")], statement.fileName, {
    type: "application/pdf",
  });
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Opens the share sheet on touch devices and downloads the PDF elsewhere. */
export async function shareStatementPdf(statement: Statement) {
  const file = await renderStatementPdf(statement);
  const usesShareSheet =
    window.matchMedia("(pointer: coarse)").matches &&
    navigator.canShare?.({ files: [file] });
  if (!usesShareSheet) return downloadFile(file);

  try {
    await navigator.share({ files: [file], title: statement.title });
  } catch (error) {
    // AbortError means the user closed the share sheet on purpose.
    if (error instanceof Error && error.name === "AbortError") return;
    downloadFile(file);
  }
}

export function statementFileName(...parts: string[]) {
  const slug = parts
    .join(" ")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug}.pdf`;
}
