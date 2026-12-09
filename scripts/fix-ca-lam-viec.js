const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../src/app/ca-lam-viec/page.tsx');
let content = fs.readFileSync(targetPath, 'utf-8');

// Replace Header container
content = content.replace(
  /<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">[\s\S]*?<\/p>\s*<\/div>\s*{\/\* Tab Selector \*\/}[\s\S]*?<\/div>\s*<\/div>/,
  `<div className="ts-card p-0 overflow-hidden">
        <div className="ts-page-header">
          <div>
            <div className="ts-page-header__eyebrow">
              <Clock />
              <span>THS-006 • CA LÀM VIỆC & SỔ QUỸ</span>
            </div>
            <h1 className="ts-page-header__title">Ca Làm Việc & Quỹ Tiền</h1>
            <p className="ts-page-header__meta">
              Quản lý mở/kết ca làm việc, kiểm kê két tiền mặt, lập phiếu thu/chi và đối chiếu ngân hàng.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={() => setActiveMainTab('shift')}
              className={activeMainTab === 'shift' ? 'ts-btn ts-btn--primary' : 'ts-btn ts-btn--secondary'}
            >
              Ca & Sổ Quỹ Tiền Mặt
            </button>
            {isOwner && (
              <button
                onClick={() => setActiveMainTab('bank')}
                className={activeMainTab === 'bank' ? 'ts-btn ts-btn--primary' : 'ts-btn ts-btn--secondary'}
              >
                <Landmark />
                <span>Đối Chiếu Ngân Hàng</span>
              </button>
            )}
          </div>
        </div>
      </div>`
);

// Replace Open Shift Card
content = content.replace(
  /<div className="bg-surface p-6 rounded-2xl border border-line space-y-4">/,
  '<div className="ts-card space-y-4">'
);

// Replace Close Shift Card
content = content.replace(
  /<div className="bg-surface p-6 rounded-2xl border border-rose-200 space-y-4">/,
  '<div className="ts-card space-y-4">'
);

// Replace Table containers
content = content.replace(
  /className="bg-surface rounded-xl border border-line overflow-hidden"/g,
  'className="ts-table-card"'
);
content = content.replace(
  /className="w-full text-left text-xs"/g,
  'className="ts-table"'
);
content = content.replace(
  /className="w-full text-left text-xs text-foreground"/g,
  'className="ts-table"'
);

// Replace inputs with ts-input
content = content.replace(/className="w-full bg-page border border-line rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:outline-none"/g, 'className="ts-input font-semibold"');
content = content.replace(/className="w-full bg-surface border border-line-strong rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-foreground focus:outline-none focus:border-rose-500"/g, 'className="ts-input ts-num font-bold"');

fs.writeFileSync(targetPath, content, 'utf-8');
console.log('Successfully updated ca-lam-viec page to ts-* design system!');
