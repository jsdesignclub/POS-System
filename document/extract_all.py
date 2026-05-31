import docx

doc = docx.Document(r'F:\webdsign project\Dewmiros book shop1.1\document\Dewmiros_BookShop_Final_Report_Complete.docx')

# Extract ALL text from paragraphs
lines = []
for para in doc.paragraphs:
    lines.append(para.text)

# Also extract from tables
for table in doc.tables:
    lines.append("--- TABLE ---")
    for row in table.rows:
        row_text = []
        for cell in row.cells:
            row_text.append(cell.text.strip())
        lines.append(' | '.join(row_text))
    lines.append("--- END TABLE ---")

output = '\n'.join(lines)
with open(r'F:\webdsign project\Dewmiros book shop1.1\document\docx_text_output.txt', 'w', encoding='utf-8') as f:
    f.write(output)
print(f"Extracted {len(lines)} lines. Written to docx_text_output.txt")
