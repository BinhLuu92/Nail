const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../src/app/bill/page.tsx');
let content = fs.readFileSync(targetPath, 'utf-8');

// Replace Bill list container & tabs
content = content.replace(
  /<div className="bg-white p-4 rounded-2xl border border-slate-200\/90 shadow-2xs flex flex-col sm:flex-row gap-4 items-center justify-between">/,
  '<div className="ts-card flex flex-col sm:flex-row gap-4 items-center justify-between">'
);

// Replace Table Card container
content = content.replace(
  /<div className="bg-surface rounded-xl border border-line overflow-hidden">/,
  '<div className="ts-table-card">'
);

// Replace Table
content = content.replace(
  /<table className="w-full text-left text-\[11px\] sm:text-xs">/,
  '<table className="ts-table">'
);

// Replace Table Header
content = content.replace(
  /<thead className="bg-rose-50\/70 text-rose-900 border-b border-line uppercase font-mono text-\[10px\] sm:text-\[11px\]">/,
  '<thead>'
);

// Replace Table Body
content = content.replace(
  /<tbody className="divide-y divide-rose-100\/60 bg-surface">/,
  '<tbody>'
);

// Replace empty row
content = content.replace(
  /<td colSpan={7} className="p-8 text-center text-muted">/,
  '<td colSpan={7} className="ts-table__empty">'
);

fs.writeFileSync(targetPath, content, 'utf-8');
console.log('Successfully updated bill page to ts-* design system!');
