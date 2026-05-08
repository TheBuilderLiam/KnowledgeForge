"""Parse uploaded documents into raw text."""
from pathlib import Path
import logging

logger = logging.getLogger(__name__)


def parse_docx(file_path: Path) -> str:
    import docx
    doc = docx.Document(str(file_path))
    parts = []
    for elem in doc.element.body:
        tag = elem.tag.split("}")[-1] if "}" in elem.tag else elem.tag
        if tag == "p":
            para = docx.text.paragraph.Paragraph(elem, doc)
            style = para.style.name if para.style else ""
            text = para.text.strip()
            if not text:
                continue
            if style.startswith("Heading"):
                level = style.replace("Heading ", "").strip()
                try:
                    hashes = "#" * int(level)
                except ValueError:
                    hashes = "##"
                parts.append(f"{hashes} {text}")
            else:
                parts.append(text)
        elif tag == "tbl":
            table = docx.table.Table(elem, doc)
            rows = []
            for row in table.rows:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells]
                rows.append("| " + " | ".join(cells) + " |")
            if rows:
                header_sep = "| " + " | ".join(["---"] * len(table.rows[0].cells)) + " |"
                parts.append(rows[0])
                parts.append(header_sep)
                parts.extend(rows[1:])
    return "\n\n".join(parts)


def parse_pdf(file_path: Path) -> tuple[str, bool]:
    """Returns (text, needs_ocr)."""
    import fitz  # PyMuPDF
    doc = fitz.open(str(file_path))
    pages = []
    total_text_len = 0
    for page in doc:
        text = page.get_text("text")
        pages.append(text)
        total_text_len += len(text.strip())
    doc.close()
    full_text = "\n\n".join(pages)
    needs_ocr = total_text_len < 100 and len(pages) > 0
    return full_text, needs_ocr


def parse_xlsx(file_path: Path) -> str:
    import openpyxl
    wb = openpyxl.load_workbook(str(file_path), read_only=True, data_only=True)
    parts = []
    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        parts.append(f"## Sheet: {sheet_name}\n")
        rows = []
        for row in ws.iter_rows(values_only=True):
            if all(cell is None for cell in row):
                continue
            cells = [str(c) if c is not None else "" for c in row]
            rows.append("| " + " | ".join(cells) + " |")
        if rows:
            sep = "| " + " | ".join(["---"] * len(list(ws.iter_rows(values_only=True))[0])) + " |"
            parts.append(rows[0])
            parts.append(sep)
            parts.extend(rows[1:])
    wb.close()
    return "\n\n".join(parts)


def parse_csv(file_path: Path) -> str:
    import pandas as pd
    try:
        df = pd.read_csv(str(file_path), encoding="utf-8")
    except UnicodeDecodeError:
        df = pd.read_csv(str(file_path), encoding="latin-1")
    return df.to_markdown(index=False)


def parse_file(file_path: Path, extension: str) -> tuple[str, dict]:
    """Parse a file and return (raw_text, extra_meta)."""
    ext = extension.lower()
    extra = {}

    if ext in (".docx", ".doc"):
        text = parse_docx(file_path)
    elif ext == ".pdf":
        text, needs_ocr = parse_pdf(file_path)
        extra["needs_ocr"] = needs_ocr
        if needs_ocr:
            extra["ocr_warning"] = (
                "This PDF appears to be scanned/image-based and may need OCR for full text extraction."
            )
    elif ext in (".xlsx", ".xls"):
        text = parse_xlsx(file_path)
    elif ext == ".csv":
        text = parse_csv(file_path)
    else:
        raise ValueError(f"Unsupported file type: {ext}")

    return text, extra
