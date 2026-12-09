// Tailwind preset cho THESTORY CRM — dùng khi webapp viết bằng Tailwind.
// tailwind.config.js:  module.exports = { presets: [require('./thestory-design-system/tailwind.preset.js')], ... }
// Vẫn phải import tokens.css (biến CSS) ở layout gốc.
const v = (n) => `var(--${n})`;
module.exports = {
  theme: {
    extend: {
      fontFamily: { sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'] },
      colors: {
        page: v('surface-page'), surface: v('surface'), subtle: v('surface-subtle'),
        border: v('border'), 'border-control': v('border-control'),
        ink: { DEFAULT: v('ink'), secondary: v('ink-secondary'), muted: v('ink-muted') },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), pressed: v('primary-pressed'), soft: v('primary-soft'), on: v('on-primary') },
        success: { DEFAULT: v('success'), soft: v('success-soft'), text: v('success-text') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft'), text: v('warning-text') },
        danger: { DEFAULT: v('danger'), hover: v('danger-hover'), soft: v('danger-soft') },
        violet: { DEFAULT: v('accent-violet'), soft: v('accent-violet-soft'), text: v('accent-violet-text') },
        'neutral-strong': v('neutral-strong'),
      },
      borderRadius: { sm: v('radius-sm'), md: v('radius-md'), lg: v('radius-lg'), xl: v('radius-xl') },
      boxShadow: { card: v('shadow-card'), raised: v('shadow-raised'), modal: v('shadow-modal'), primary: v('shadow-primary') },
      height: { 'control-sm': v('control-sm'), 'control-md': v('control-md'), 'control-lg': v('control-lg') },
      width: { sidebar: v('sidebar-width') },
      maxWidth: { content: v('content-max') },
    },
  },
};
