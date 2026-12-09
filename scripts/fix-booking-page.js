const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, '../src/app/booking/page.tsx');
let content = fs.readFileSync(targetPath, 'utf-8');

// Replace Top Header
content = content.replace(
  /<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">[\s\S]*?<\/button>\s*<\/div>/,
  `<div className="ts-card p-0 overflow-hidden">
        <div className="ts-page-header">
          <div>
            <div className="ts-page-header__eyebrow">
              <CalendarDays />
              <span>THS-015 • SƠ ĐỒ LỊCH HẸN</span>
            </div>
            <h1 className="ts-page-header__title">Sơ Đồ Ghế & Lịch Booking Salon</h1>
            <p className="ts-page-header__meta">
              Quản lý trạng thái ghế thực tế (Real-time), phân công thợ phục vụ và sắp lịch hẹn
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={() => setShowAddBookingModal(true)}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Đặt Lịch Booking Mới</span>
            </button>
          </div>
        </div>
      </div>`
);

// Replace 4 KPI Cards
content = content.replace(/className="glass-panel p-4 flex flex-col justify-between space-y-2"/g, 'className="ts-card ts-stat"');

// Replace Station cards
content = content.replace(/className={`relative glass-panel p-6 transition-all duration-200 cursor-pointer \${[\s\S]*?}`}/g, 'className="ts-card space-y-4 cursor-pointer"');

// Replace Modal overlays
content = content.replace(/className="fixed inset-0 z-50 bg-black\/60 flex items-center justify-center p-4 backdrop-blur-xs"/g, 'className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"');
content = content.replace(/className="p-6 bg-surface border border-line rounded-2xl max-w-md w-full space-y-4"/g, 'className="ts-card max-w-md w-full space-y-4"');
content = content.replace(/className="p-6 bg-surface border border-line rounded-2xl max-w-lg w-full space-y-4 animate-in fade-in zoom-in-95 duration-150"/g, 'className="ts-card max-w-lg w-full space-y-4"');

fs.writeFileSync(targetPath, content, 'utf-8');
console.log('Successfully updated booking page to ts-* design system!');
