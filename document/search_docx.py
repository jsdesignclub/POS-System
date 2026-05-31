import docx
import re
import sys

doc = docx.Document(r'F:\webdsign project\Dewmiros book shop1.1\document\Dewmiros_BookShop_Final_Report_Complete.docx')

# Extract all text from paragraphs
full_text = []
for para in doc.paragraphs:
    full_text.append(para.text)
text = '\n'.join(full_text)

# Also extract from tables
for table in doc.tables:
    for row in table.rows:
        row_text = []
        for cell in row.cells:
            row_text.append(cell.text)
        full_text.append(' | '.join(row_text))
text = '\n'.join(full_text)

terms = ['cash session', 'cash_sessions', 'cash sessions', 'session', 'opening balance', 'closing balance', 'shift management', 'shift', 'cash register', 'cash drawer', 'float']
lines = text.split('\n')

# Search mode: print matching lines with context
found_any = False
for i, line in enumerate(lines):
    lower = line.lower()
    for term in terms:
        if term.lower() in lower:
            found_any = True
            start = max(0, i-2)
            end = min(len(lines), i+3)
            print(f'=== Match: "{term}" at line {i+1} ===')
            for j in range(start, end):
                prefix = '>' if j == i else ' '
                print(f'{prefix} {j+1}: {lines[j]}')
            print()
            break

if not found_any:
    print("No direct matches found. Dumping all text for manual inspection...")
    for i, line in enumerate(lines):
        if line.strip():
            print(f"{i+1}: {line}")
