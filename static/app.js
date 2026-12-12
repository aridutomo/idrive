/* iDrive — SPA tanpa framework */
'use strict';

// ================= util =================
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isWide = () => matchMedia('(min-width: 960px)').matches;

function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

const P = {
  menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  recent: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  starO: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
  people: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  move: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 12v-3h-4v-4h4V8l5 5-5 5z',
  info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  chevR: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  chevL: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  gridV: 'M3 3v8h8V3H3zm6 6H5V5h4v4zm-6 4v8h8v-8H3zm6 6H5v-4h4v4zm4-16v8h8V3h-8zm6 6h-4V5h4v4zm-6 4v8h8v-8h-8zm6 6h-4v-4h4v4z',
  listV: 'M3 14h4v-4H3v4zm0 5h4v-4H3v4zM3 9h4V5H3v4zm5 5h13v-4H8v4zm0 5h13v-4H8v4zM8 5v4h13V5H8z',
  newFolder: 'M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
  uploadFile: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11zM8 15.01l1.41 1.41L11 14.84V19h2v-4.16l1.59 1.59L16 15.01 12.01 11z',
  uploadFolder: 'M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7 7v4h-2v-4H8l4-4 4 4h-3z',
  camera: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
  restore: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.95 8.95 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
  logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
  lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
  shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
  install: 'M18 1.01 8 1c-1.1 0-2 .9-2 2v3h2V5h10v14H8v-1H6v3c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM10 15h2V8H5v2h3.59L3 15.59 4.41 17 10 11.41z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  sort: 'M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z',
  copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
  personAdd: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  openNew: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  refresh: 'M17.65 6.35A7.96 7.96 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
  video: 'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
  audio: 'M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z',
  doc: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  sheet: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM8 19H5v-3h3v3zm0-5H5v-3h3v3zm0-5H5V6h3v3zm11 10h-9v-3h9v3zm0-5h-9v-3h9v3zm0-5h-9V6h9v3z',
  slide: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 13H5V8h14v8z',
  zip: 'M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-2 6h-2v2h2v2h-2v2h-2v-2h2v-2h-2v-2h2v-2h-2V8h2v2h2v2z',
  code: 'M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z',
  file: 'M6 2c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z',
  pdf: 'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z',
  apk: 'M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.64.64 0 0 0-.83.22l-1.88 3.24a11.4 11.4 0 0 0-8.94 0L5.65 5.67a.64.64 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z',
  group: 'M12 12.75c1.63 0 3.07.39 4.24.9 1.08.48 1.76 1.56 1.76 2.73V18H6v-1.61c0-1.18.68-2.26 1.76-2.73 1.17-.52 2.61-.91 4.24-.91zM4 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm1.13 1.1c-.37-.06-.74-.1-1.13-.1-.99 0-1.93.21-2.78.58A2.01 2.01 0 0 0 0 16.43V18h4.5v-1.61c0-.83.23-1.61.63-2.29zM20 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm4 3.43c0-.81-.48-1.53-1.22-1.85A6.95 6.95 0 0 0 20 14c-.39 0-.76.04-1.13.1.4.68.63 1.46.63 2.29V18H24v-1.57zM12 6c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3z',
  photo: 'M22 16V4c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2zm-11-4 2.03 2.71L16 11l4 5H8l3-4zM2 6v14c0 1.1.9 2 2 2h14v-2H4V6H2z',
  play: 'M8 5v14l11-7z',
  saveGallery: 'M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2zm-6 .67 2.59-2.58L17 11.5l-5 5-5-5 1.41-1.41L11 12.67V3h2z',
  backup: 'M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.99 5.99 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z',
  cloud: 'M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.99 5.99 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24"><path d="${P[n]}"/></svg>`;

function fmtSize(b) {
  if (b == null) return '';
  if (b < 1024) return b + ' B';
  const u = ['KB', 'MB', 'GB', 'TB'];
  let i = -1;
  do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
  return (b >= 100 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2)).replace('.', ',') + ' ' + u[i];
}
function fmtDate(ts) {
  const d = new Date(ts * 1000), n = new Date();
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === n.toDateString()) return 'Hari ini ' + time;
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Kemarin ' + time;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
}
const fmtFull = (ts) => new Date(ts * 1000).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

const EXT = (name) => (name.includes('.') ? name.split('.').pop().toLowerCase() : '');
const TEXT_EXT = new Set(['txt', 'md', 'json', 'js', 'ts', 'css', 'html', 'xml', 'csv', 'log', 'yml', 'yaml', 'toml', 'ini', 'conf', 'sh', 'py', 'rs', 'go', 'java', 'php', 'sql', 'env', 'c', 'cpp', 'h', 'kt', 'swift', 'vue', 'jsx', 'tsx']);

function ftype(n) {
  if (n.is_dir) return { icon: 'folder', color: '#64748b', bg: '#e2e8f0', label: 'Folder' };
  const m = n.mime || '', e = EXT(n.name);
  if (m.startsWith('image/')) return { icon: 'image', color: '#e11d48', bg: '#ffe4e6', label: 'Gambar', kind: 'image' };
  if (m.startsWith('video/')) return { icon: 'video', color: '#dc2626', bg: '#fee2e2', label: 'Video', kind: 'video' };
  if (m.startsWith('audio/')) return { icon: 'audio', color: '#9333ea', bg: '#f3e8ff', label: 'Audio', kind: 'audio' };
  if (m === 'application/pdf') return { icon: 'pdf', color: '#dc2626', bg: '#fee2e2', label: 'PDF', kind: 'pdf' };
  if (['xls', 'xlsx', 'ods', 'csv'].includes(e)) return { icon: 'sheet', color: '#16a34a', bg: '#dcfce7', label: 'Spreadsheet', kind: e === 'csv' ? 'text' : null };
  if (['ppt', 'pptx', 'odp', 'key'].includes(e)) return { icon: 'slide', color: '#ea580c', bg: '#ffedd5', label: 'Presentasi' };
  if (['doc', 'docx', 'odt', 'rtf', 'pages'].includes(e)) return { icon: 'doc', color: '#2563eb', bg: '#dbeafe', label: 'Dokumen' };
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz'].includes(e)) return { icon: 'zip', color: '#a16207', bg: '#fef9c3', label: 'Arsip' };
  if (e === 'apk') return { icon: 'apk', color: '#16a34a', bg: '#dcfce7', label: 'Aplikasi Android' };
  if (TEXT_EXT.has(e) || m.startsWith('text/')) return { icon: ['txt', 'md', 'log'].includes(e) ? 'doc' : 'code', color: '#0891b2', bg: '#cffafe', label: 'Teks', kind: 'text' };
  return { icon: 'file', color: '#64748b', bg: '#e2e8f0', label: 'File' };
}
const DARK = matchMedia('(prefers-color-scheme: dark)');
function ficonHTML(n, cls = 'ficon', useThumb = true) {
  const t = ftype(n);
  const bg = DARK.matches ? t.color + '26' : t.bg;
  const img = useThumb && hasThumb(n) ? `<img loading="lazy" decoding="async" alt="" src="${thumbUrl(n)}" onerror="this.remove()">` : '';
  return `<div class="${cls}" style="background:${bg};color:${t.color}">${ic(t.icon)}${img}</div>`;
}
const isMedia = (n) => !n.is_dir && /^(image|video)\//.test(n.mime || '');
const hasThumb = (n) => !n.is_dir && (
  (/^image\/(jpeg|png|webp|gif|bmp)$/.test(n.mime || '') && n.size < 80 * 1024 * 1024) ||
  /^image\/(heic|heif)/.test(n.mime || '') || /^video\//.test(n.mime || ''));
const fmtDur = (d) => { if (!d && d !== 0) return ''; d = Math.round(d); const m = Math.floor(d / 60), s = d % 60; return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; };
// Web Share dengan file (iPhone/Android) -> "Simpan Gambar" ke galeri
const canShareFiles = (() => {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/jpeg' })], 'x.jpg', { type: 'image/jpeg' })] })); }
  catch { return false; }
})();

// ================= API =================
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function api(path, opts = {}) {
  const o = { method: opts.method || 'GET', headers: { 'x-drive': '1' }, credentials: 'same-origin' };
  if (opts.body !== undefined) { o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
  let r;
  try { r = await fetch('/api' + path, o); }
  catch { throw new ApiError('Tidak dapat terhubung ke server', 0); }
  let data = null;
  try { data = await r.json(); } catch { /* kosong */ }
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith('/login') && !S.publicToken) { S.me = null; renderLogin(); }
    throw new ApiError((data && data.error) || 'Terjadi kesalahan (' + r.status + ')', r.status);
  }
  return data;
}

// URL berkas: mode login vs halaman link publik
const contentUrl = (n, dl) => (S.publicToken ? `/api/public/${S.publicToken}/file/${n.id}` : `/api/nodes/${n.id}/content`) + (dl ? '?download=1' : '');
const thumbUrl = (n) => (S.publicToken ? `/api/public/${S.publicToken}/thumb/${n.id}` : `/api/nodes/${n.id}/thumb`);
const previewUrl = (n) => (S.publicToken ? `/api/public/${S.publicToken}/preview/${n.id}` : `/api/nodes/${n.id}/preview`);
const zipUrl = (n) => (S.publicToken ? `/api/public/${S.publicToken}/zip/${n.id}` : `/api/nodes/${n.id}/zip`);

function download(n) {
  const a = document.createElement('a');
  a.href = n.is_dir ? zipUrl(n) : contentUrl(n, true);
  a.download = n.is_dir ? n.name + '.zip' : n.name;
  document.body.appendChild(a); a.click(); a.remove();
  if (n.is_dir) toast('Menyiapkan ZIP… unduhan akan dimulai sebentar lagi');
}

// ================= state =================
const S = {
  me: null,
  route: { view: 'drive', id: 'root' },
  items: [],
  path: [],
  folder: null,
  loading: false,
  layout: localStorage.getItem('layout') || 'list',
  sort: JSON.parse(localStorage.getItem('sort') || '{"by":"name","dir":1}'),
  filter: null,
  selected: new Set(),
  publicToken: null,
  installPrompt: null,
};

// ================= overlay stack (tombol back Android menutup sheet) =================
const overlays = [];
let ignorePop = 0;
let spareEntry = false;
function pushOverlay(el, onClose) {
  document.body.appendChild(el);
  overlays.push({ el, onClose });
  if (spareEntry) { spareEntry = false; history.replaceState({ ov: 1 }, ''); }
  else history.pushState({ ov: 1 }, '');
  return el;
}
function closeOverlay(opts = {}) {
  const o = overlays.pop();
  if (!o) return;
  o.el.remove();
  o.onClose && o.onClose();
  if (opts.fromPop) return;
  if (opts.keep) { spareEntry = true; return; }
  ignorePop++; history.back();
}
function closeOverlayFor(el, opts) {
  if (overlays.length && overlays[overlays.length - 1].el === el) closeOverlay(opts);
}
/** Tutup overlay teratas lalu jalankan fn; overlay baru di fn memakai ulang entri history. */
function thenRun(fn) {
  closeOverlay({ keep: true });
  try { fn && fn(); } finally {
    if (spareEntry) { spareEntry = false; ignorePop++; history.back(); }
  }
}
window.addEventListener('popstate', () => {
  if (ignorePop > 0) { ignorePop--; return; }
  if (overlays.length) { closeOverlay({ fromPop: true }); return; }
  route();
});

// ================= toast =================
function toast(msg, action) {
  let box = $('.toasts');
  if (!box) { box = h('<div class="toasts"></div>'); document.body.appendChild(box); }
  const t = h(`<div class="toast"><span>${esc(msg)}</span></div>`);
  if (action) {
    const b = h(`<button>${esc(action.label)}</button>`);
    b.onclick = () => { t.remove(); action.fn(); };
    t.appendChild(b);
  }
  box.appendChild(t);
  setTimeout(() => t.remove(), action ? 6000 : 3200);
}
const fail = (e) => toast(e.message || String(e));

// ================= menu / bottom sheet =================
/**
 * items: [{icon, label, fn, danger, right}] | 'hr'
 * Desktop: menu melayang dekat anchor/kursor. HP: bottom sheet.
 */
function menu(items, { anchor, event, head } = {}) {
  const scrim = h('<div class="scrim"></div>');
  const wide = isWide() && (anchor || event);
  const box = h(wide ? '<div class="menu"></div>' : '<div class="sheet"><div class="grip"></div></div>');
  if (head && !wide) box.appendChild(h(`<div class="sheet-head">${head}</div>`));
  for (const it of items) {
    if (it === 'hr') { box.appendChild(h('<hr>')); continue; }
    if (!it) continue;
    const b = h(`<button class="mi ${it.danger ? 'danger' : ''}">${ic(it.icon)}<span>${esc(it.label)}</span>${it.right ? `<span class="r">${esc(it.right)}</span>` : ''}</button>`);
    b.onclick = (e) => { e.stopPropagation(); thenRun(it.fn); };
    box.appendChild(b);
  }
  scrim.appendChild(box);
  if (wide) scrim.classList.add('clear');
  scrim.addEventListener('click', (e) => { if (e.target === scrim) closeOverlayFor(scrim); });
  scrim.addEventListener('contextmenu', (e) => { e.preventDefault(); closeOverlayFor(scrim); });
  pushOverlay(scrim);
  if (wide) {
    let x, y;
    if (event && event.clientX) { x = event.clientX; y = event.clientY; }
    else { const r = anchor.getBoundingClientRect(); x = r.right - 230; y = r.bottom + 4; }
    const mw = box.offsetWidth, mh = box.offsetHeight;
    x = Math.max(8, Math.min(x, innerWidth - mw - 8));
    if (y + mh > innerHeight - 8) y = Math.max(8, y - mh - (anchor ? anchor.offsetHeight + 8 : 0));
    box.style.left = x + 'px'; box.style.top = y + 'px';
  }
}

// ================= dialogs =================
function dialog(html, { wide, onMount } = {}) {
  return new Promise((resolve) => {
    const scrim = h(`<div class="scrim"><div class="dialog ${wide ? 'wide' : ''}">${html}</div></div>`);
    let result = null;
    const done = (v) => { result = v; closeOverlayFor(scrim); };
    scrim.addEventListener('click', (e) => { if (e.target === scrim) done(null); });
    scrim.querySelectorAll('[data-cancel]').forEach((b) => (b.onclick = () => done(null)));
    pushOverlay(scrim, () => resolve(result));
    onMount && onMount(scrim, done);
  });
}

function prompt({ title, value = '', label, placeholder = '', ok = 'Simpan', selectStem }) {
  return dialog(
    `<h2>${esc(title)}</h2>
     <form>
       <div class="field">${label ? `<label>${esc(label)}</label>` : ''}
         <input class="input" name="v" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" required>
       </div>
       <div class="actions"><button type="button" class="btn ghost" data-cancel>Batal</button><button class="btn primary">${esc(ok)}</button></div>
     </form>`,
    {
      onMount(el, done) {
        const inp = $('input', el);
        setTimeout(() => {
          inp.focus();
          if (selectStem && value.lastIndexOf('.') > 0) inp.setSelectionRange(0, value.lastIndexOf('.'));
          else inp.select();
        }, 60);
        $('form', el).onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (v) done(v); };
      },
    }
  );
}

function confirmDlg({ title, text, ok = 'OK', danger }) {
  return dialog(
    `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
     <div class="actions"><button class="btn ghost" data-cancel>Batal</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button></div>`,
    { onMount(el, done) { $('[data-ok]', el).onclick = () => done(true); } }
  );
}

// ================= ROUTER =================
function go(url, replace) {
  if (replace) history.replaceState({}, '', url); else history.pushState({}, '', url);
  route();
}
function parseRoute() {
  const p = location.pathname, q = new URLSearchParams(location.search);
  if (p.startsWith('/s/')) return { view: 'public', token: p.split('/')[2], folder: q.get('f') };
  if (p.startsWith('/folder/')) return { view: 'drive', id: decodeURIComponent(p.split('/')[2] || 'root') };
  const m = { '/photos': 'photos', '/backup': 'backup', '/recent': 'recent', '/starred': 'starred', '/shared': 'shared', '/trash': 'trash', '/admin': 'admin', '/search': 'search' };
  if (m[p]) return { view: m[p], q: q.get('q') || '', tab: q.get('tab') || 'users' };
  return { view: 'drive', id: 'root' };
}

async function route() {
  const r = parseRoute();
  if (r.view === 'public') { S.publicToken = r.token; return renderPublic(r); }
  S.publicToken = null;
  if (!S.me) {
    try { S.me = await api('/me'); } catch (e) { if (e.status === 401 || e.status === 0) return renderLogin(e.status === 0 ? e.message : ''); return; }
  }
  const prev = S.route;
  S.route = r;
  if (prev.view !== r.view || prev.id !== r.id) { S.selected.clear(); S.filter = null; }
  if ($('.shell')) updateShell(); else renderShell();
  loadView();
}

// ================= LOGIN =================
function renderLogin(msg = '') {
  $('#app').innerHTML = `
  <div class="login-wrap">
    <form class="login-card" autocomplete="on">
      <img class="logo" src="/icons/icon.svg" alt="">
      <h1>iDrive</h1>
      <p class="sub">Masuk untuk mengakses file Anda</p>
      <div class="field"><label>Username atau email</label>
        <input class="input" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
      <div class="field"><label>Password</label>
        <input class="input" name="password" type="password" autocomplete="current-password" required></div>
      <div class="err">${esc(msg)}</div>
      <button class="btn primary block">Masuk</button>
      <div class="foot">Akun hanya dibuat oleh Super Admin.<br>Hubungi admin untuk mendapatkan akses.</div>
    </form>
  </div>`;
  const f = $('.login-card');
  setTimeout(() => f.username.focus(), 50);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button', f);
    btn.disabled = true; btn.innerHTML = '<div class="spinner sm"></div>';
    try {
      await api('/login', { method: 'POST', body: { username: f.username.value.trim(), password: f.password.value } });
      S.me = await api('/me');
      if (location.pathname.startsWith('/s/')) history.replaceState({}, '', '/');
      route();
    } catch (err) {
      $('.err', f).textContent = err.message;
      btn.disabled = false; btn.textContent = 'Masuk';
    }
  };
}

// ================= SHELL =================
const NAV = [
  { view: 'drive', icon: 'home', label: 'Drive Saya', short: 'Beranda', url: '/' },
  { view: 'photos', icon: 'photo', label: 'Foto', short: 'Foto', url: '/photos' },
  { view: 'recent', icon: 'recent', label: 'Terbaru', short: 'Terbaru', url: '/recent' },
  { view: 'starred', icon: 'star', label: 'Berbintang', short: 'Bintang', url: '/starred' },
  { view: 'shared', icon: 'link', label: 'Dibagikan', short: 'Dibagikan', url: '/shared' },
  { view: 'trash', icon: 'trash', label: 'Sampah', url: '/trash' },
];

function storageHTML() {
  const me = S.me;
  const cap = me.quota || me.used + me.disk_free;
  const pct = cap ? Math.min(100, (me.used / cap) * 100) : 0;
  return `<div class="storage">
    <div style="display:flex;align-items:center;gap:8px;font-weight:650;font-size:14px">${ic('cloud', 'sm')} Penyimpanan</div>
    <div class="bar"><i style="width:${Math.max(pct, 1.5)}%"></i></div>
    <div class="txt">${fmtSize(me.used)} dari ${fmtSize(cap)} digunakan</div>
    ${me.quota ? '' : `<div class="txt">Sisa disk server: ${fmtSize(me.disk_free)}</div>`}
  </div>`;
}

function renderShell() {
  const r = S.route;
  const me = S.me;
  const navActive = r.view === 'search' ? null : r.view;
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand-row"><img src="/icons/icon.svg" alt="">iDrive</div>
      <button class="new-btn" data-act="new">${ic('add')} Baru</button>
      ${NAV.map((n) => `<button class="nav-i ${navActive === n.view ? 'on' : ''}" data-go="${n.url}">${ic(n.icon)}${n.label}</button>`).join('')}
      ${me.is_admin ? `<button class="nav-i ${navActive === 'admin' ? 'on' : ''}" data-go="/admin">${ic('shield')}Kelola Pengguna</button>` : ''}
      <div class="spacer"></div>
      <button class="nav-i" data-install hidden>${ic('install')}Instal aplikasi</button>
      ${storageHTML()}
    </aside>
    <main class="main">
      <header class="topbar"><div class="topbar-inner" id="topbar"></div></header>
      <div id="view"></div>
    </main>
  </div>
  <button class="fab" data-act="new" aria-label="Baru" ${['drive', 'photos', 'recent', 'starred'].includes(r.view) ? '' : 'hidden'}>${ic('add')}</button>
  <nav class="bottomnav">
    ${NAV.filter((n) => n.short).map((n) => `<button class="${navActive === n.view ? 'on' : ''}" data-go="${n.url}"><span class="pill">${ic(n.icon)}</span>${n.short}</button>`).join('')}
  </nav>`;
  $('#app').onclick = (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { go(g.dataset.go); return; }
    if (e.target.closest('[data-act="new"]')) newMenu(e.target.closest('[data-act="new"]'));
    if (e.target.closest('[data-install]')) installApp();
  };
  renderTopbar();
  updateInstallUI();
}

function updateShell() {
  const v = S.route.view === 'search' ? null : S.route.view;
  document.querySelectorAll('.sidebar [data-go], .bottomnav [data-go]').forEach((b) => {
    const nav = NAV.find((n) => n.url === b.dataset.go);
    b.classList.toggle('on', (nav ? nav.view : 'admin') === v);
  });
  $('.fab').hidden = !['drive', 'photos', 'recent', 'starred'].includes(S.route.view);
  renderTopbar();
}

function renderTopbar() {
  const tb = $('#topbar');
  if (!tb) return;
  const n = S.selected.size;
  // jangan render ulang saat pengguna sedang mengetik di kotak pencarian
  if (!n && S.route.view === 'search' && document.activeElement && tb.contains(document.activeElement) && $('form', tb)) return;
  if (n > 0) {
    const sel = selectedNodes();
    const trash = S.route.view === 'trash';
    const allStar = sel.every((x) => x.starred);
    tb.innerHTML = `<div class="selbar" style="flex:1">
      <button class="icon-btn" data-a="clear" title="Batal">${ic('close')}</button>
      <span class="count">${n} dipilih</span>
      ${trash
        ? `<button class="icon-btn" data-a="restore" title="Pulihkan">${ic('restore')}</button>
           <button class="icon-btn" data-a="purge" title="Hapus permanen">${ic('trash')}</button>`
        : `${canShareFiles && sel.some(isMedia) ? `<button class="icon-btn" data-a="gallery" title="Simpan ke Galeri">${ic('saveGallery')}</button>` : ''}
           <button class="icon-btn" data-a="download" title="Unduh">${ic('download')}</button>
           <button class="icon-btn" data-a="move" title="Pindahkan">${ic('move')}</button>
           <button class="icon-btn" data-a="trash" title="Hapus">${ic('trash')}</button>`}
      <button class="icon-btn" data-a="more" title="Lainnya">${ic('more')}</button>
    </div>`;
    tb.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'clear') clearSel();
      else if (a === 'more') {
        const selAll = () => { (S.route.view === 'photos' ? S.items : visibleItems()).forEach((x) => S.selected.add(x.id)); renderItems(); renderTopbar(); };
        menu([
          !trash && { icon: allStar ? 'star' : 'starO', label: allStar ? 'Hapus bintang' : 'Beri bintang', fn: () => bulk('star', selectedNodes()) },
          { icon: 'check', label: 'Pilih semua', fn: selAll },
          { icon: 'close', label: 'Batalkan pilihan', fn: clearSel },
        ], { anchor: e.target.closest('[data-a]') });
      }
      else bulk(a, selectedNodes());
    };
    return;
  }
  const q = S.route.view === 'search' ? S.route.q : '';
  tb.innerHTML = `
    <form class="search" role="search">
      <button type="button" class="icon-btn" data-a="${q ? 'back' : 'focus'}">${ic(q ? 'back' : 'search')}</button>
      <input name="q" type="search" placeholder="Telusuri di Drive" value="${esc(q)}" enterkeyhint="search" autocomplete="off">
      ${q ? `<button type="button" class="icon-btn" data-a="clearq">${ic('close')}</button>` : ''}
      <button type="button" class="avatar-btn d-hide" data-a="profile"><div class="avatar">${esc(S.me.username[0])}</div></button>
    </form>
    <button type="button" class="avatar-btn d-only" data-a="profile" title="${esc(S.me.username)}"><div class="avatar">${esc(S.me.username[0])}</div></button>`;
  const f = $('form', tb);
  let timer;
  f.q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const v = f.q.value.trim();
      if (v) go('/search?q=' + encodeURIComponent(v), S.route.view === 'search');
    }, 350);
  };
  f.onsubmit = (e) => { e.preventDefault(); const v = f.q.value.trim(); if (v) go('/search?q=' + encodeURIComponent(v), S.route.view === 'search'); f.q.blur(); };
  tb.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'focus') f.q.focus();
    if (a === 'back') history.length > 1 ? history.back() : go('/');
    if (a === 'clearq') { f.q.value = ''; f.q.focus(); }
    if (a === 'profile') profileSheet(e.target.closest('[data-a]'));
  };
}

// ================= VIEW LOADING =================
const TITLES = { photos: 'Foto', backup: 'Backup iPhone', recent: 'Terbaru', starred: 'Berbintang', shared: 'Dibagikan', trash: 'Sampah', search: 'Hasil pencarian' };

async function loadView(silent) {
  const r = S.route;
  const view = $('#view');
  if (r.view === 'admin') return renderAdmin();
  if (r.view === 'backup') return renderBackup();
  if (r.view === 'photos') return loadPhotos(silent ? 'refresh' : 'reset');
  if (!silent) {
    S.items = [];
    S.path = [];
    S.folder = null;
    view.innerHTML = toolbarHTML() + skeletonHTML();
    bindToolbar();
  }
  try {
    let data;
    if (r.view === 'drive') data = await api('/folders/' + encodeURIComponent(r.id));
    else if (r.view === 'search') data = await api('/search?q=' + encodeURIComponent(r.q));
    else data = await api('/' + r.view);
    if (S.route !== r) return;
    S.items = data.items;
    S.path = data.path || [];
    S.folder = data.folder || null;
    for (const id of [...S.selected]) if (!S.items.some((x) => x.id === id)) S.selected.delete(id);
    view.innerHTML = toolbarHTML() + '<div id="items"></div>';
    bindToolbar();
    renderItems();
    renderTopbar();
  } catch (e) {
    if (S.route !== r) return;
    if (e.status === 404 && r.view === 'drive') { toast('Folder tidak ditemukan'); go('/', true); return; }
    view.innerHTML = toolbarHTML() + `<div class="empty"><h3>Gagal memuat</h3><p>${esc(e.message)}</p><button class="btn tonal" onclick="loadView()">${ic('refresh', 'sm')} Coba lagi</button></div>`;
    bindToolbar();
  }
}
const refresh = () => { if (!S.publicToken && !['admin', 'backup'].includes(S.route.view)) loadView(true); };

function skeletonHTML() {
  return `<div class="list skeleton">${Array.from({ length: 8 }, () => `<div class="row"><div class="ficon"></div><div class="meta"><div class="bar" style="width:${40 + Math.random() * 40}%"></div><div class="bar" style="width:30%"></div></div></div>`).join('')}</div>`;
}

function toolbarHTML() {
  const r = S.route;
  if (r.view === 'photos') {
    return `<div class="toolbar"><h1 class="page-title">Foto</h1>
      <button class="btn tonal" data-go="/backup">${ic('backup', 'sm')} Backup iPhone</button></div>`;
  }
  let left;
  if (r.view === 'drive') {
    const crumbs = [{ id: 'root', name: 'Drive Saya' }, ...S.path];
    left = `<nav class="crumbs">${crumbs.map((c, i) => `${i ? `<span class="sep">${ic('chevR')}</span>` : ''}<button data-crumb="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</nav>`;
  } else {
    left = `<h1 class="page-title">${TITLES[r.view] || ''}</h1>`;
  }
  const extra = r.view === 'trash' ? `<button class="btn ghost" data-t="empty">Kosongkan</button>` : '';
  const folderMore = r.view === 'drive' && S.folder ? `<button class="icon-btn" data-t="fmore" title="Opsi folder">${ic('more')}</button>` : '';
  const chips = ['drive', 'search', 'starred', 'recent', 'shared'].includes(r.view)
    ? `<div class="chips">${[['image', 'Gambar'], ['video', 'Video'], ['doc', 'Dokumen'], ['folder', 'Folder']]
        .filter(([k]) => !(k === 'folder' && r.view === 'recent'))
        .map(([k, l]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-filter="${k}">${S.filter === k ? ic('check', 'sm') : ''}${l}</button>`).join('')}</div>`
    : '';
  const banner = r.view === 'drive' && r.id === 'root' ? installBannerHTML() : '';
  return `${banner}<div class="toolbar">${left}${folderMore}${extra}
    <button class="icon-btn" data-t="sort" title="Urutkan">${ic('sort')}</button>
    <button class="icon-btn" data-t="layout" title="Tampilan">${ic(S.layout === 'list' ? 'gridV' : 'listV')}</button>
  </div>${r.view === 'trash' ? '<div class="hint" style="padding:0 20px 8px">Item di sampah dihapus permanen otomatis setelah 30 hari.</div>' : ''}${chips}`;
}

function bindToolbar() {
  const v = $('#view');
  const ib = $('.install-banner', v);
  if (ib) {
    $('[data-install-go]', ib).onclick = installApp;
    $('[data-install-x]', ib).onclick = () => { localStorage.setItem('installDismissed', '1'); ib.hidden = true; };
    updateInstallUI();
  }
  v.querySelectorAll('[data-crumb]').forEach((b) => (b.onclick = () => go(b.dataset.crumb === 'root' ? '/' : '/folder/' + b.dataset.crumb)));
  v.querySelectorAll('[data-filter]').forEach((b) => (b.onclick = () => {
    S.filter = S.filter === b.dataset.filter ? null : b.dataset.filter;
    v.querySelectorAll('[data-filter]').forEach((c) => {
      const on = c.dataset.filter === S.filter;
      c.classList.toggle('on', on);
      c.innerHTML = (on ? ic('check', 'sm') : '') + c.textContent;
    });
    renderItems();
  }));
  const t = (k) => v.querySelector(`[data-t="${k}"]`);
  t('layout') && (t('layout').onclick = () => {
    S.layout = S.layout === 'list' ? 'grid' : 'list';
    localStorage.setItem('layout', S.layout);
    t('layout').innerHTML = ic(S.layout === 'list' ? 'gridV' : 'listV');
    renderItems();
  });
  t('sort') && (t('sort').onclick = (e) => {
    const opt = (by, label) => ({
      icon: S.sort.by === by ? 'check' : 'sort', label,
      right: S.sort.by === by ? (S.sort.dir > 0 ? 'Naik ↑' : 'Turun ↓') : '',
      fn: () => { S.sort = { by, dir: S.sort.by === by ? -S.sort.dir : by === 'name' ? 1 : -1 }; localStorage.setItem('sort', JSON.stringify(S.sort)); renderItems(); },
    });
    menu([opt('name', 'Nama'), opt('updated', 'Terakhir diubah'), opt('size', 'Ukuran')], { anchor: e.currentTarget, head: '<div class="t">Urutkan berdasarkan</div>' });
  });
  t('empty') && (t('empty').onclick = async () => {
    if (!S.items.length) return toast('Sampah sudah kosong');
    if (!(await confirmDlg({ title: 'Kosongkan sampah?', text: 'Semua item di sampah akan dihapus permanen dan tidak bisa dipulihkan.', ok: 'Hapus permanen', danger: true }))) return;
    try { await api('/trash/empty', { method: 'POST' }); toast('Sampah dikosongkan'); refreshMe(); refresh(); } catch (e) { fail(e); }
  });
  t('fmore') && (t('fmore').onclick = (e) => itemMenu(S.folder, e.currentTarget, null, true));
}

function visibleItems() {
  let items = S.items.slice();
  const f = S.filter;
  if (f) items = items.filter((n) => {
    const t = ftype(n);
    if (f === 'folder') return n.is_dir;
    if (f === 'image') return t.kind === 'image';
    if (f === 'video') return t.kind === 'video';
    if (f === 'doc') return ['doc', 'pdf', 'sheet', 'slide'].includes(t.icon) || t.kind === 'text';
    return true;
  });
  if (S.route.view === 'recent' || S.route.view === 'trash') return items;
  const { by, dir } = S.sort;
  items.sort((a, b) => {
    if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
    let c = 0;
    if (by === 'updated') c = a.updated_at - b.updated_at;
    else if (by === 'size') c = a.size - b.size;
    if (!c) c = a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' });
    return c * dir;
  });
  return items;
}

function emptyHTML() {
  const r = S.route;
  const msgs = {
    drive: ['Folder ini masih kosong', 'Ketuk tombol + untuk mengunggah file atau membuat folder.', true],
    recent: ['Belum ada file', 'File yang baru diunggah akan muncul di sini.'],
    starred: ['Belum ada yang berbintang', 'Beri bintang pada file atau folder penting agar mudah ditemukan.'],
    shared: ['Belum ada yang dibagikan', 'Buat link berbagi dari menu ⋮ pada file atau folder.'],
    trash: ['Sampah kosong', 'Item yang dihapus akan muncul di sini selama 30 hari.'],
    search: ['Tidak ditemukan', `Tidak ada file yang cocok dengan “${r.q}”.`],
  };
  const [t, p, up] = S.filter ? ['Tidak ada item', 'Tidak ada item yang cocok dengan filter.'] : (msgs[r.view] || ['Kosong', '']);
  return `<div class="empty">
    <svg class="ill" viewBox="0 0 160 120"><defs><linearGradient id="eg" x1="0" x2="1"><stop offset="0" stop-color="var(--primary)"/><stop offset="1" stop-color="var(--primary-2)"/></linearGradient></defs>
      <ellipse cx="80" cy="108" rx="56" ry="7" fill="var(--surface-3)"/>
      <path d="M30 34a8 8 0 0 1 8-8h26l10 10h48a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z" fill="url(#eg)" opacity=".18"/>
      <path d="M30 46a8 8 0 0 1 8-8h84a8 8 0 0 1 8 8v50a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z" fill="url(#eg)" opacity=".9"/>
      <path d="M80 60v26M67 73h26" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>
    <h3>${esc(t)}</h3><p>${esc(p)}</p>
    ${up && !S.filter ? `<button class="btn primary" onclick="pickFiles()">${ic('uploadFile', 'sm')} Unggah file</button>` : ''}
  </div>`;
}

function subLine(n) {
  const r = S.route.view;
  const parts = [];
  if (n.starred && r !== 'starred') parts.push(`<span class="badge-star">${ic('star')}</span>`);
  if (n.share) parts.push(ic('link'));
  let txt = r === 'trash' && n.trashed_at ? 'Dihapus ' + fmtDate(n.trashed_at) : fmtDate(n.updated_at);
  if (!n.is_dir) txt += ' · ' + fmtSize(n.size);
  parts.push(`<span>${esc(txt)}</span>`);
  return parts.join('');
}

function renderItems() {
  const box = $('#items');
  if (!box) return;
  if (S.route.view === 'photos' && !S.publicToken) return renderPhotos(box);
  const items = visibleItems();
  if (!items.length) { box.innerHTML = emptyHTML(); return; }
  const sel = S.selected;
  const pub = !!S.publicToken;
  if (S.layout === 'grid') {
    const folders = items.filter((n) => n.is_dir), files = items.filter((n) => !n.is_dir);
    const card = (n) => `<div class="card ${n.is_dir ? 'folder' : ''} ${sel.has(n.id) ? 'sel' : ''}" data-id="${esc(n.id)}">
        ${sel.has(n.id) ? `<div class="selmark">${ic('check')}</div>` : ''}
        <div class="thumb" style="color:${ftype(n).color}">${ic(ftype(n).icon)}${hasThumb(n) ? `<img loading="lazy" decoding="async" alt="" src="${thumbUrl(n)}" onerror="this.remove()">` : ''}</div>
        <div class="cap"><div class="mini" style="color:${ftype(n).color}">${ic(ftype(n).icon)}</div><div class="name" title="${esc(n.name)}">${esc(n.name)}</div>
        <button class="icon-btn" data-more>${ic('more')}</button></div></div>`;
    box.innerHTML =
      (folders.length ? `<div class="section-label">Folder</div><div class="grid">${folders.map(card).join('')}</div>` : '') +
      (files.length ? `<div class="section-label">File</div><div class="grid">${files.map(card).join('')}</div>` : '');
  } else {
    box.innerHTML = `<div class="list-head d-only"><span class="h-name">Nama</span><span class="col">${S.route.view === 'trash' ? 'Dihapus' : 'Terakhir diubah'}</span><span class="col size">Ukuran</span><span style="width:44px"></span></div>
    <div class="list">${items.map((n) => `<div class="row ${sel.has(n.id) ? 'sel' : ''}" data-id="${esc(n.id)}">
        <div class="ficon-wrap" data-check>${sel.has(n.id) ? `<div class="ficon" style="background:var(--primary);color:var(--on-primary)">${ic('check')}</div>` : ficonHTML(n)}</div>
        <div class="meta"><div class="name">${esc(n.name)}</div><div class="sub">${subLine(n)}</div></div>
        <span class="col">${n.starred && !pub ? '<span class="badge-star" style="display:inline-block;vertical-align:-3px;margin-right:4px">' + ic('star', 'sm') + '</span>' : ''}${esc(fmtDate(S.route.view === 'trash' && n.trashed_at ? n.trashed_at : n.updated_at))}</span>
        <span class="col size">${n.is_dir ? '—' : fmtSize(n.size)}</span>
        <button class="icon-btn" data-more>${ic('more')}</button>
      </div>`).join('')}</div>`;
  }
  bindItems(box, items);
}

function bindItems(box, items) {
  const byId = new Map(items.map((n) => [n.id, n]));
  let lpTimer = null, lpFired = false, startX = 0, startY = 0;
  const pub = !!S.publicToken;
  box.onclick = (e) => {
    const el = e.target.closest('[data-id]');
    if (!el) return;
    const n = byId.get(el.dataset.id);
    if (lpFired) { lpFired = false; return; }
    if (e.target.closest('[data-more]')) { itemMenu(n, e.target.closest('[data-more]')); return; }
    if (!pub && (S.selected.size > 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('[data-check]') && isWide())) { toggleSel(n.id); return; }
    openNode(n, items);
  };
  box.oncontextmenu = (e) => {
    const el = e.target.closest('[data-id]');
    if (!el || !isWide()) return;
    e.preventDefault();
    itemMenu(byId.get(el.dataset.id), null, e);
  };
  if (pub) return;
  box.addEventListener('touchstart', (e) => {
    const el = e.target.closest('[data-id]');
    if (!el || e.target.closest('[data-more]')) return;
    lpFired = false;
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
    lpTimer = setTimeout(() => {
      lpFired = true;
      navigator.vibrate && navigator.vibrate(18);
      toggleSel(el.dataset.id);
    }, 480);
  }, { passive: true });
  const cancel = () => clearTimeout(lpTimer);
  box.addEventListener('touchmove', (e) => {
    if (Math.abs(e.touches[0].clientX - startX) > 8 || Math.abs(e.touches[0].clientY - startY) > 8) cancel();
  }, { passive: true });
  box.addEventListener('touchend', cancel);
  box.addEventListener('touchcancel', cancel);
}

function toggleSel(id) {
  S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id);
  renderItems(); renderTopbar();
}
function clearSel() { S.selected.clear(); renderItems(); renderTopbar(); }
const selectedNodes = () => S.items.filter((n) => S.selected.has(n.id));

function openNode(n, list) {
  if (n.is_dir) {
    if (S.publicToken) return go(`/s/${S.publicToken}?f=${n.id}`);
    if (S.route.view === 'trash') return itemMenu(n);
    return go('/folder/' + n.id);
  }
  openViewer(n, list.filter((x) => !x.is_dir));
}

// ================= ITEM ACTIONS =================
function itemMenu(n, anchor, event, isCurrentFolder) {
  const head = `${ficonHTML(n)}<div class="t">${esc(n.name)}</div>`;
  if (S.publicToken) {
    return menu([{ icon: 'download', label: n.is_dir ? 'Unduh ZIP' : 'Unduh', fn: () => download(n) }], { anchor, event, head });
  }
  if (S.route.view === 'trash') {
    return menu([
      { icon: 'restore', label: 'Pulihkan', fn: () => bulk('restore', [n]) },
      { icon: 'trash', label: 'Hapus permanen', danger: true, fn: () => bulk('purge', [n]) },
    ], { anchor, event, head });
  }
  const items = [
    { icon: 'link', label: n.share ? 'Kelola link berbagi' : 'Bagikan link', fn: () => shareDialog(n) },
    { icon: 'download', label: n.is_dir ? 'Unduh sebagai ZIP' : 'Unduh', fn: () => download(n) },
    canShareFiles && isMedia(n) && { icon: 'saveGallery', label: 'Simpan ke Galeri', fn: () => saveToGallery([n]) },
    { icon: 'edit', label: 'Ganti nama', fn: () => renameNode(n) },
    { icon: 'move', label: 'Pindahkan', fn: () => moveNodes([n]) },
    { icon: n.starred ? 'star' : 'starO', label: n.starred ? 'Hapus bintang' : 'Beri bintang', fn: () => bulk('star', [n], !n.starred) },
    { icon: 'info', label: 'Detail', fn: () => detailsDialog(n) },
    'hr',
    { icon: 'trash', label: 'Pindahkan ke sampah', danger: true, fn: () => bulk('trash', [n], undefined, isCurrentFolder) },
  ];
  if (!isCurrentFolder && !S.selected.size && isWide()) items.splice(1, 0, { icon: 'check', label: 'Pilih', fn: () => toggleSel(n.id) });
  if (!isCurrentFolder && !isWide()) items.push({ icon: 'check', label: 'Pilih beberapa', fn: () => toggleSel(n.id) });
  menu(items, { anchor, event, head });
}

async function bulk(action, nodes, value, leaveFolder) {
  if (!nodes.length) return;
  try {
    if (action === 'download') {
      nodes.forEach((n, i) => setTimeout(() => download(n), i * 400));
      clearSel(); return;
    }
    if (action === 'move') return moveNodes(nodes);
    if (action === 'gallery') return saveToGallery(nodes);
    if (action === 'star') {
      const v = value ?? !nodes.every((n) => n.starred);
      await Promise.all(nodes.map((n) => api('/nodes/' + n.id, { method: 'PATCH', body: { starred: v } })));
      toast(v ? 'Diberi bintang' : 'Bintang dihapus');
    } else if (action === 'trash') {
      await Promise.all(nodes.map((n) => api(`/nodes/${n.id}/trash`, { method: 'POST' })));
      const label = nodes.length === 1 ? `“${nodes[0].name}” dipindahkan ke sampah` : `${nodes.length} item dipindahkan ke sampah`;
      toast(label, { label: 'Urungkan', fn: async () => { await Promise.all(nodes.map((n) => api(`/nodes/${n.id}/restore`, { method: 'POST' }))); if (leaveFolder) go('/folder/' + nodes[0].id); else refresh(); } });
      if (leaveFolder) { S.selected.clear(); go(nodes[0].parent_id ? '/folder/' + nodes[0].parent_id : '/'); return; }
    } else if (action === 'restore') {
      await Promise.all(nodes.map((n) => api(`/nodes/${n.id}/restore`, { method: 'POST' })));
      toast(nodes.length === 1 ? 'Item dipulihkan' : `${nodes.length} item dipulihkan`);
    } else if (action === 'purge') {
      if (!(await confirmDlg({ title: 'Hapus permanen?', text: `${nodes.length === 1 ? '“' + nodes[0].name + '”' : nodes.length + ' item'} akan dihapus selamanya dan tidak bisa dipulihkan.`, ok: 'Hapus permanen', danger: true }))) return;
      await Promise.all(nodes.map((n) => api('/nodes/' + n.id, { method: 'DELETE' })));
      toast('Dihapus permanen'); refreshMe();
    }
    S.selected.clear();
    renderTopbar();
    refresh();
  } catch (e) { fail(e); refresh(); }
}

async function renameNode(n) {
  const v = await prompt({ title: 'Ganti nama', value: n.name, ok: 'Ganti nama', selectStem: !n.is_dir });
  if (!v || v === n.name) return;
  try {
    await api('/nodes/' + n.id, { method: 'PATCH', body: { name: v } });
    toast('Nama diganti');
    if (S.folder && S.folder.id === n.id) loadView(true);
    else refresh();
  } catch (e) { fail(e); }
}

async function newFolder() {
  const v = await prompt({ title: 'Folder baru', value: 'Folder tanpa nama', ok: 'Buat' });
  if (!v) return;
  try {
    const parent = S.route.view === 'drive' ? S.route.id : 'root';
    await api('/folders', { method: 'POST', body: { parent_id: parent, name: v } });
    if (S.route.view !== 'drive') go('/'); else refresh();
  } catch (e) { fail(e); }
}

async function moveNodes(nodes) {
  const ids = new Set(nodes.map((n) => n.id));
  let cur = { id: 'root', name: 'Drive Saya', parent: null };
  const scrimP = dialog(`<h2>Pindahkan ${nodes.length === 1 ? '“' + esc(nodes[0].name) + '”' : nodes.length + ' item'}</h2>
    <div class="picker-head"><button class="icon-btn" data-up hidden>${ic('back')}</button><span class="t"></span></div>
    <div class="picker-list"></div>
    <div class="actions"><button class="btn ghost" data-new>${ic('newFolder', 'sm')} Folder baru</button><span style="flex:1"></span><button class="btn ghost" data-cancel>Batal</button><button class="btn primary" data-ok>Pindahkan ke sini</button></div>`,
  {
    onMount(el, done) {
      const list = $('.picker-list', el), up = $('[data-up]', el), title = $('.t', el);
      const load = async () => {
        title.textContent = cur.name;
        up.hidden = cur.id === 'root';
        list.innerHTML = '<div style="padding:24px;display:grid;place-items:center"><div class="spinner sm"></div></div>';
        try {
          const d = await api('/folders/' + cur.id);
          cur.parent = d.path.length > 1 ? d.path[d.path.length - 2] : (cur.id === 'root' ? null : { id: 'root', name: 'Drive Saya' });
          const dirs = d.items.filter((x) => x.is_dir && !ids.has(x.id));
          list.innerHTML = dirs.length ? '' : '<div class="hint" style="padding:18px;text-align:center">Tidak ada subfolder</div>';
          for (const x of dirs) {
            const b = h(`<button class="mi">${ic('folder')}<span>${esc(x.name)}</span><span class="r">${ic('chevR', 'sm')}</span></button>`);
            b.onclick = () => { cur = { id: x.id, name: x.name }; load(); };
            list.appendChild(b);
          }
        } catch (e) { list.innerHTML = `<div class="err" style="padding:16px">${esc(e.message)}</div>`; }
      };
      up.onclick = () => { if (cur.parent) { cur = { ...cur.parent }; load(); } };
      $('[data-new]', el).onclick = async () => {
        const name = await prompt({ title: 'Folder baru', value: 'Folder baru', ok: 'Buat' });
        if (!name) return;
        try { await api('/folders', { method: 'POST', body: { parent_id: cur.id, name } }); load(); } catch (e) { fail(e); }
      };
      $('[data-ok]', el).onclick = () => done(cur.id);
      load();
    },
  });
  const target = await scrimP;
  if (!target) return;
  try {
    await Promise.all(nodes.map((n) => api('/nodes/' + n.id, { method: 'PATCH', body: { parent_id: target } })));
    toast(`${nodes.length === 1 ? 'Item' : nodes.length + ' item'} dipindahkan`, { label: 'Buka', fn: () => go(target === 'root' ? '/' : '/folder/' + target) });
    S.selected.clear(); renderTopbar(); refresh();
  } catch (e) { fail(e); refresh(); }
}

async function shareDialog(n) {
  let token = n.share;
  await dialog(`<h2>Bagikan “${esc(n.name)}”</h2>
    <div data-body><div style="display:grid;place-items:center;padding:20px"><div class="spinner sm"></div></div></div>
    <div class="actions"><button class="btn ghost" data-off hidden style="color:var(--danger)">Nonaktifkan link</button><span style="flex:1"></span><button class="btn primary" data-cancel>Selesai</button></div>`,
  {
    async onMount(el) {
      const body = $('[data-body]', el), off = $('[data-off]', el);
      const show = () => {
        const url = location.origin + '/s/' + token;
        body.innerHTML = `<p>Siapa pun yang memiliki link ini dapat ${n.is_dir ? 'melihat dan mengunduh isi folder ini' : 'melihat dan mengunduh file ini'} tanpa login.</p>
          <div class="linkbox"><input readonly value="${esc(url)}"><button class="btn tonal" data-copy>${ic('copy', 'sm')} Salin</button></div>
          ${navigator.share ? `<button class="btn ghost" data-native style="margin-top:10px">${ic('openNew', 'sm')} Bagikan ke aplikasi lain…</button>` : ''}`;
        off.hidden = false;
        $('[data-copy]', body).onclick = async () => {
          try { await navigator.clipboard.writeText(url); toast('Link disalin'); }
          catch { $('input', body).select(); document.execCommand('copy'); toast('Link disalin'); }
        };
        const nat = $('[data-native]', body);
        nat && (nat.onclick = () => navigator.share({ title: n.name, url }).catch(() => {}));
      };
      off.onclick = async () => {
        try { await api(`/nodes/${n.id}/share`, { method: 'DELETE' }); toast('Link berbagi dinonaktifkan'); closeOverlayFor(el); refresh(); } catch (e) { fail(e); }
      };
      if (!token) {
        try { token = (await api(`/nodes/${n.id}/share`, { method: 'POST' })).token; n.share = token; refresh(); }
        catch (e) { body.innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
      }
      show();
    },
  });
}

async function detailsDialog(n) {
  const t = ftype(n);
  let loc = 'Drive Saya';
  if (n.parent_id) {
    try { const d = await api('/folders/' + n.parent_id); loc = ['Drive Saya', ...d.path.map((p) => p.name)].join(' / '); } catch { /* abaikan */ }
  }
  dialog(`<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">${ficonHTML(n).replace('class="ficon"', 'class="ficon" style="width:56px;height:56px"')}<h2 style="margin:0;word-break:break-word">${esc(n.name)}</h2></div>
    <dl class="kv">
      <dt>Jenis</dt><dd>${esc(t.label)}${n.mime && !n.is_dir ? ` <span class="hint">(${esc(n.mime)})</span>` : ''}</dd>
      ${n.is_dir ? '' : `<dt>Ukuran</dt><dd>${fmtSize(n.size)} <span class="hint">(${n.size.toLocaleString('id-ID')} byte)</span></dd>`}
      ${n.taken_at ? `<dt>Diambil</dt><dd>${fmtFull(n.taken_at)}</dd>` : ''}
      ${n.duration ? `<dt>Durasi</dt><dd>${fmtDur(n.duration)}</dd>` : ''}
      <dt>Lokasi</dt><dd>${esc(loc)}</dd>
      <dt>Dibuat</dt><dd>${fmtFull(n.created_at)}</dd>
      <dt>Diubah</dt><dd>${fmtFull(n.updated_at)}</dd>
      <dt>Berbagi</dt><dd>${n.share ? 'Siapa pun dengan link' : 'Pribadi'}</dd>
    </dl>
    <div class="actions"><button class="btn primary" data-cancel>Tutup</button></div>`);
}

// ================= NEW MENU / UPLOAD PICKERS =================
function newMenu(anchor) {
  const acts = [
    { icon: 'newFolder', label: 'Folder', fn: newFolder },
    { icon: 'uploadFile', label: 'Upload file', fn: pickFiles },
    { icon: 'uploadFolder', label: 'Upload folder', fn: () => $('#pick-folder').click() },
    { icon: 'camera', label: 'Kamera', fn: () => $('#pick-camera').click() },
  ];
  if (isWide()) {
    return menu(acts.filter((a) => a.icon !== 'camera').map((a, i) => (i === 1 ? ['hr', a] : [a])).flat(), { anchor });
  }
  const scrim = h('<div class="scrim"><div class="sheet"><div class="grip"></div><div class="sheet-head"><div class="t">Buat baru</div></div><div class="grid-actions"></div></div></div>');
  const grid = $('.grid-actions', scrim);
  for (const a of acts) {
    const b = h(`<button><span class="gi">${ic(a.icon)}</span>${esc(a.label)}</button>`);
    b.onclick = () => thenRun(a.fn);
    grid.appendChild(b);
  }
  scrim.onclick = (e) => { if (e.target === scrim) closeOverlayFor(scrim); };
  pushOverlay(scrim);
}
function pickFiles() { $('#pick-files').click(); }

function uploadTarget() {
  return S.route.view === 'drive' ? S.route.id : 'root';
}
function bindPickers() {
  const handle = (inp) => {
    inp.onchange = () => {
      const inPhotos = S.route.view === 'photos';
      const files = [...inp.files].map((f) => ({ file: f, rel: f.webkitRelativePath || (inPhotos ? 'Kamera iPhone/' + f.name : '') }));
      inp.value = '';
      if (files.length) enqueue(files, uploadTarget());
    };
  };
  handle($('#pick-files')); handle($('#pick-folder')); handle($('#pick-camera'));

  // drag & drop (desktop)
  let depth = 0, overlay = null;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragenter', (e) => {
    if (!hasFiles(e) || !S.me || S.publicToken) return;
    e.preventDefault(); depth++;
    if (!overlay) { overlay = h(`<div class="drop"><div>${ic('uploadFile')} Lepaskan untuk mengunggah</div></div>`); document.body.appendChild(overlay); }
  });
  addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; overlay?.remove(); overlay = null; } });
  addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; overlay?.remove(); overlay = null;
    if (!S.me || S.publicToken) return;
    const target = uploadTarget();
    const entries = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (!entries.length) return enqueue([...e.dataTransfer.files].map((f) => ({ file: f, rel: '' })), target);
    const out = [];
    const walk = async (entry, prefix) => {
      if (entry.isFile) {
        const f = await new Promise((res, rej) => entry.file(res, rej));
        out.push({ file: f, rel: prefix ? prefix + f.name : '' });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        let batch;
        do {
          batch = await new Promise((res, rej) => reader.readEntries(res, rej));
          for (const c of batch) await walk(c, prefix + entry.name + '/');
        } while (batch.length);
      }
    };
    for (const en of entries) await walk(en, '');
    if (out.length) enqueue(out, target);
  });
}

// ================= UPLOAD ENGINE =================
const U = { queue: [], active: 0, max: 3, panel: null, min: false, seq: 0, refreshTimer: null };

function enqueue(files, parentId) {
  for (const { file, rel } of files) {
    U.queue.push({ id: ++U.seq, file, rel, parentId, loaded: 0, status: 'wait', xhr: null, uploadId: null, cancelled: false });
  }
  toast(`Mengunggah ${files.length} item…`);
  renderUploads();
  pump();
}

function pump() {
  while (U.active < U.max) {
    const job = U.queue.find((j) => j.status === 'wait');
    if (!job) break;
    U.active++;
    job.status = 'up';
    runJob(job).finally(() => { U.active--; renderUploads(); pump(); });
  }
}

function putChunk(job, uploadId, offset, blob) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    job.xhr = x;
    x.open('PUT', `/api/uploads/${uploadId}?offset=${offset}`);
    x.setRequestHeader('x-drive', '1');
    x.setRequestHeader('content-type', 'application/octet-stream');
    x.upload.onprogress = (e) => { job.loaded = offset + e.loaded; scheduleUploadRender(); };
    x.onload = () => {
      let d = {};
      try { d = JSON.parse(x.responseText); } catch { /* */ }
      if (x.status >= 200 && x.status < 300) resolve(d);
      else reject(Object.assign(new Error(d.error || 'HTTP ' + x.status), { status: x.status }));
    };
    x.onerror = () => reject(Object.assign(new Error('Koneksi terputus'), { status: 0 }));
    x.onabort = () => reject(Object.assign(new Error('Dibatalkan'), { status: -1 }));
    x.send(blob);
  });
}

async function runJob(job) {
  const f = job.file;
  try {
    const init = await api('/uploads', { method: 'POST', body: { name: f.name, size: f.size, parent_id: job.parentId, relative_path: job.rel || null } });
    job.uploadId = init.id;
    const cs = init.chunk_size;
    let offset = 0, retries = 0;
    while (offset < f.size) {
      if (job.cancelled) throw Object.assign(new Error('Dibatalkan'), { status: -1 });
      try {
        const r = await putChunk(job, init.id, offset, f.slice(offset, offset + cs));
        offset = r.received; retries = 0;
      } catch (e) {
        if (e.status === -1) throw e;
        const m = /^offset:(\d+)$/.exec(e.message);
        if (e.status === 409 && m) { offset = +m[1]; continue; }
        if ((e.status === 0 || e.status >= 500) && retries < 8) {
          retries++;
          job.status = 'retry'; scheduleUploadRender();
          await new Promise((r) => setTimeout(r, Math.min(30000, 1000 * 2 ** retries)));
          job.status = 'up';
          continue;
        }
        throw e;
      }
    }
    job.loaded = f.size;
    await api(`/uploads/${init.id}/complete`, { method: 'POST' });
    job.status = 'done';
    scheduleRefresh(job.parentId);
  } catch (e) {
    if (job.uploadId && e.status !== undefined) api(`/uploads/${job.uploadId}`, { method: 'DELETE' }).catch(() => {});
    job.status = job.cancelled || e.status === -1 ? 'cancel' : 'error';
    job.error = e.message;
  }
}

function scheduleRefresh(parentId) {
  clearTimeout(U.refreshTimer);
  U.refreshTimer = setTimeout(() => {
    refreshMe();
    if (['drive', 'recent', 'photos'].includes(S.route.view)) refresh();
  }, 500);
}

let upRaf = 0;
function scheduleUploadRender() { if (!upRaf) upRaf = requestAnimationFrame(() => { upRaf = 0; renderUploads(); }); }

function renderUploads() {
  if (!U.queue.length) { U.panel?.remove(); U.panel = null; return; }
  if (!U.panel) {
    U.panel = h('<div class="uploads"></div>');
    document.body.appendChild(U.panel);
    U.panel.onclick = (e) => {
      const b = e.target.closest('[data-u]');
      if (!b) return;
      const a = b.dataset.u;
      if (a === 'min') { U.min = !U.min; renderUploads(); }
      else if (a === 'close') {
        const clear = () => { U.queue.forEach(cancelJob); U.queue = []; renderUploads(); };
        if (U.queue.some((j) => ['wait', 'up', 'retry'].includes(j.status))) {
          confirmDlg({ title: 'Batalkan upload?', text: 'Upload yang sedang berjalan akan dibatalkan.', ok: 'Batalkan upload', danger: true }).then((ok) => ok && clear());
        } else clear();
      } else if (a === 'cancel') cancelJob(U.queue.find((j) => j.id == b.dataset.id));
      else if (a === 'retry') {
        const j = U.queue.find((x) => x.id == b.dataset.id);
        Object.assign(j, { status: 'wait', loaded: 0, cancelled: false, uploadId: null, error: null });
        renderUploads(); pump();
      }
    };
  }
  const q = U.queue;
  const running = q.filter((j) => ['wait', 'up', 'retry'].includes(j.status)).length;
  const done = q.filter((j) => j.status === 'done').length;
  const errs = q.filter((j) => j.status === 'error').length;
  const total = q.reduce((s, j) => s + j.file.size, 0) || 1;
  const loaded = q.reduce((s, j) => s + (j.status === 'done' ? j.file.size : j.loaded), 0);
  const title = running ? `Mengunggah ${running} item · ${Math.floor((loaded / total) * 100)}%` : `${done} upload selesai${errs ? `, ${errs} gagal` : ''}`;
  U.panel.classList.toggle('min', U.min);
  const statusTxt = (j) => ({
    wait: 'Menunggu…', retry: 'Koneksi terputus, mencoba lagi…', cancel: 'Dibatalkan',
    up: `${fmtSize(j.loaded)} / ${fmtSize(j.file.size)}`,
    done: `<span class="st-ok">Selesai · ${fmtSize(j.file.size)}</span>`,
    error: `<span class="st-err">${esc(j.error || 'Gagal')}</span>`,
  }[j.status]);
  U.panel.innerHTML = `<div class="total"><i style="width:${running ? (loaded / total) * 100 : 100}%"></i></div>
    <div class="uh"><span class="t">${title}</span>
      <button class="icon-btn" data-u="min">${ic(U.min ? 'chevL' : 'chevR', '')}</button>
      <button class="icon-btn" data-u="close">${ic('close')}</button></div>
    <div class="ub">${q.slice(-200).reverse().map((j) => `<div class="ur">
      ${ficonHTML({ name: j.file.name, mime: j.file.type, size: j.file.size }, 'ficon', false)}
      <div class="m"><div class="n">${esc(j.rel || j.file.name)}</div><div class="s">${statusTxt(j)}</div>
        ${['up', 'retry'].includes(j.status) ? `<div class="prog"><i style="width:${(j.loaded / (j.file.size || 1)) * 100}%"></i></div>` : ''}</div>
      ${['wait', 'up', 'retry'].includes(j.status) ? `<button class="icon-btn" data-u="cancel" data-id="${j.id}">${ic('close', 'sm')}</button>` : ''}
      ${j.status === 'error' ? `<button class="icon-btn" data-u="retry" data-id="${j.id}">${ic('refresh', 'sm')}</button>` : ''}
      ${j.status === 'done' ? `<span class="st-ok" style="padding:10px">${ic('check', 'sm')}</span>` : ''}
    </div>`).join('')}</div>`;
  const minBtn = $('[data-u="min"]', U.panel);
  minBtn.style.transform = U.min ? 'rotate(90deg)' : 'rotate(90deg) scaleX(-1)';
}
function cancelJob(j) {
  if (!j || !['wait', 'up', 'retry'].includes(j.status)) return;
  j.cancelled = true;
  if (j.status === 'wait') j.status = 'cancel';
  j.xhr && j.xhr.abort();
  renderUploads();
}
addEventListener('beforeunload', (e) => {
  if (U.queue.some((j) => ['wait', 'up', 'retry'].includes(j.status))) { e.preventDefault(); e.returnValue = ''; }
});

// ================= VIEWER =================
function openViewer(n, list) {
  let idx = Math.max(0, list.findIndex((x) => x.id === n.id));
  const el = h(`<div class="viewer">
    <div class="vh"><button class="icon-btn" data-v="close">${ic('back')}</button><span class="t"></span>
      <button class="icon-btn" data-v="open" title="Buka di tab baru">${ic('openNew')}</button>
      ${canShareFiles ? `<button class="icon-btn" data-v="gallery" title="Simpan ke Galeri">${ic('saveGallery')}</button>` : ''}
      <button class="icon-btn" data-v="dl" title="Unduh">${ic('download')}</button>
      ${S.publicToken ? '' : `<button class="icon-btn" data-v="more">${ic('more')}</button>`}</div>
    <div class="stage"></div>
    <button class="icon-btn nav prev" data-v="prev">${ic('chevL')}</button>
    <button class="icon-btn nav next" data-v="next">${ic('chevR')}</button>
  </div>`);
  const stage = $('.stage', el);
  let textCtl = null;
  const show = () => {
    const cur = list[idx];
    textCtl && textCtl.abort();
    $('.t', el).textContent = cur.name;
    $('[data-v="prev"]', el).style.visibility = idx > 0 ? '' : 'hidden';
    $('[data-v="next"]', el).style.visibility = idx < list.length - 1 ? '' : 'hidden';
    const t = ftype(cur), url = contentUrl(cur);
    $('[data-v="gallery"]', el) && ($('[data-v="gallery"]', el).hidden = !isMedia(cur));
    if (t.kind === 'image' && cur.mime !== 'image/svg+xml' && !/tiff/.test(cur.mime)) {
      stage.innerHTML = `<div class="spinner" style="position:absolute"></div><img alt="">`;
      const img = $('img', stage);
      img.onload = () => $('.spinner', stage)?.remove();
      img.onerror = () => { stage.innerHTML = noPreview(cur, 'Gambar tidak dapat ditampilkan'); };
      img.src = previewUrl(cur);
      let zoom = false;
      img.ondblclick = () => { zoom = !zoom; img.style.transform = zoom ? 'scale(2)' : ''; };
    } else if (t.kind === 'video') {
      stage.innerHTML = `<video controls playsinline autoplay preload="metadata" src="${url}"></video>`;
    } else if (t.kind === 'audio') {
      stage.innerHTML = `<div class="nofmt">${ficonHTML(cur, 'ficon', false)}<h3>${esc(cur.name)}</h3><p>${fmtSize(cur.size)}</p><audio controls autoplay src="${url}" style="width:min(420px,90vw)"></audio></div>`;
    } else if (t.kind === 'pdf' && isWide()) {
      stage.innerHTML = `<iframe src="${url}" title="PDF"></iframe>`;
    } else if (t.kind === 'text' && cur.size < 2 * 1024 * 1024) {
      stage.innerHTML = '<div class="spinner"></div>';
      textCtl = new AbortController();
      fetch(url, { signal: textCtl.signal, credentials: 'same-origin' })
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((txt) => { stage.innerHTML = '<pre></pre>'; $('pre', stage).textContent = txt; })
        .catch((e) => { if (e?.name !== 'AbortError') stage.innerHTML = noPreview(cur); });
    } else {
      stage.innerHTML = noPreview(cur, t.kind === 'pdf' ? 'Ketuk “Buka” untuk melihat PDF' : null);
    }
  };
  const noPreview = (cur, msg) => `<div class="nofmt">${ficonHTML(cur, 'ficon', false)}<h3>${esc(cur.name)}</h3>
    <p>${esc(msg || 'Pratinjau tidak tersedia untuk jenis file ini')} · ${fmtSize(cur.size)}</p>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
      ${ftype(cur).kind === 'pdf' ? `<a class="btn tonal" href="${contentUrl(cur)}" target="_blank" rel="noopener">${ic('openNew', 'sm')} Buka</a>` : ''}
      <a class="btn primary" href="${contentUrl(cur, true)}" download>${ic('download', 'sm')} Unduh</a></div></div>`;
  const step = (d) => { const ni = idx + d; if (ni >= 0 && ni < list.length) { idx = ni; show(); } };
  el.onclick = (e) => {
    const a = e.target.closest('[data-v]')?.dataset.v;
    if (a === 'close') closeOverlayFor(el);
    else if (a === 'prev') step(-1);
    else if (a === 'next') step(1);
    else if (a === 'dl') download(list[idx]);
    else if (a === 'gallery') saveToGallery([list[idx]]);
    else if (a === 'open') window.open(contentUrl(list[idx]), '_blank', 'noopener');
    else if (a === 'more') itemMenu(list[idx], e.target.closest('[data-v]'));
    else if (e.target.tagName === 'IMG' || e.target === stage) el.classList.toggle('chrome-off');
  };
  // swipe kiri/kanan
  let sx = 0, sy = 0, st = 0;
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); } }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!sx) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = 0;
    if (Date.now() - st < 600 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && !(visualViewport && visualViewport.scale > 1.05)) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  const onKey = (e) => {
    if (overlays[overlays.length - 1]?.el !== el) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'Escape') closeOverlayFor(el);
  };
  addEventListener('keydown', onKey);
  pushOverlay(el, () => { removeEventListener('keydown', onKey); textCtl && textCtl.abort(); el.querySelectorAll('video,audio').forEach((m) => m.pause()); });
  show();
}

// ================= GALERI FOTO =================
let photoObserver = null;

async function loadPhotos(mode) {
  const r = S.route;
  const view = $('#view');
  if (mode === 'reset') {
    S.items = []; S.photoMore = true; S.photoLoading = false;
    view.innerHTML = toolbarHTML() + `<div id="items"><div class="pgrid">${'<div class="ph sk"></div>'.repeat(24)}</div></div>`;
    bindToolbar();
  }
  if (S.photoLoading || (mode === 'more' && !S.photoMore)) return;
  S.photoLoading = true;
  try {
    const offset = mode === 'more' ? S.items.length : 0;
    const limit = mode === 'refresh' ? Math.max(240, S.items.length) : 240;
    const d = await api(`/photos?offset=${offset}&limit=${limit}`);
    if (S.route !== r) return;
    S.items = mode === 'more' ? S.items.concat(d.items) : d.items;
    S.photoMore = d.more;
    for (const id of [...S.selected]) if (!S.items.some((x) => x.id === id)) S.selected.delete(id);
    renderItems();
    renderTopbar();
  } catch (e) {
    if (S.route === r && mode !== 'more') $('#items').innerHTML = `<div class="empty"><h3>Gagal memuat</h3><p>${esc(e.message)}</p></div>`;
  } finally { S.photoLoading = false; }
}

function dayLabel(ts) {
  const d = new Date(ts * 1000), n = new Date();
  if (d.toDateString() === n.toDateString()) return 'Hari ini';
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
}

function renderPhotos(box) {
  photoObserver && photoObserver.disconnect();
  const items = S.items;
  if (!items.length) {
    box.innerHTML = `<div class="empty">
      <svg class="ill" viewBox="0 0 24 24" style="width:96px;height:96px;color:var(--primary);opacity:.85"><path fill="currentColor" d="${P.photo}"/></svg>
      <h3>Belum ada foto</h3><p>Unggah foto dan video, atau aktifkan backup otomatis dari iPhone.</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn primary" onclick="pickFiles()">${ic('uploadFile', 'sm')} Unggah</button>
        <button class="btn tonal" data-go="/backup">${ic('backup', 'sm')} Backup iPhone</button></div></div>`;
    return;
  }
  const sel = S.selected;
  let html = '', curDay = '';
  for (const n of items) {
    const ts = n.taken_at || n.created_at;
    const day = new Date(ts * 1000).toDateString();
    if (day !== curDay) {
      if (curDay) html += '</div>';
      html += `<div class="pgroup-h">${esc(dayLabel(ts))}</div><div class="pgrid">`;
      curDay = day;
    }
    const video = /^video\//.test(n.mime || '');
    html += `<div class="ph ${sel.has(n.id) ? 'sel' : ''}" data-id="${esc(n.id)}">
      <div class="fb" style="color:${ftype(n).color}">${ic(ftype(n).icon)}</div>
      <img loading="lazy" decoding="async" alt="" src="${thumbUrl(n)}" onerror="this.remove()">
      ${video ? `<span class="dur">${ic('play')}${esc(fmtDur(n.duration))}</span>` : ''}
      ${n.starred ? `<span class="pstar">${ic('star')}</span>` : ''}
      <span class="chk" data-check>${ic('check')}</span>
    </div>`;
  }
  html += '</div>';
  if (S.photoMore) html += '<div class="psentinel"><div class="spinner sm"></div></div>';
  html += `<div class="hint" style="text-align:center;padding:18px">${items.length}${S.photoMore ? '+' : ''} foto & video</div>`;
  box.innerHTML = html;
  bindItems(box, items);
  const sentinel = $('.psentinel', box);
  if (sentinel) {
    photoObserver = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadPhotos('more'); }, { rootMargin: '1200px' });
    photoObserver.observe(sentinel);
  }
}

// ================= SIMPAN KE GALERI (Web Share) =================
function saveToGallery(nodes) {
  nodes = nodes.filter(isMedia);
  if (!nodes.length) return toast('Pilih foto atau video');
  if (!canShareFiles) { nodes.forEach((n, i) => setTimeout(() => download(n), i * 400)); return; }
  const total = nodes.reduce((a, n) => a + n.size, 0);
  const ctl = new AbortController();
  dialog(`<h2>Simpan ke Galeri</h2>
    <p data-msg>Menyiapkan ${nodes.length} file (${fmtSize(total)})…</p>
    <div class="prog" style="height:6px"><i style="width:0"></i></div>
    <p class="hint" style="margin:12px 0 0">Setelah siap, ketuk <b>Simpan</b> lalu pilih <b>Simpan Gambar</b> / <b>Simpan Video</b> (iPhone) atau <b>Galeri</b> / <b>Foto</b> (Android).</p>
    <div class="actions"><button class="btn ghost" data-cancel>Batal</button><button class="btn primary" data-go-share disabled>${ic('saveGallery', 'sm')} Simpan</button></div>`,
  {
    async onMount(el, done) {
      const bar = $('.prog i', el), msg = $('[data-msg]', el), btn = $('[data-go-share]', el);
      const files = [];
      let loaded = 0;
      try {
        for (const n of nodes) {
          const r = await fetch(contentUrl(n), { credentials: 'same-origin', signal: ctl.signal });
          if (!r.ok) throw new Error('Gagal mengambil ' + n.name);
          const reader = r.body.getReader();
          const parts = [];
          for (;;) {
            const { done: fin, value } = await reader.read();
            if (fin) break;
            parts.push(value); loaded += value.length;
            bar.style.width = Math.min(100, (loaded / (total || 1)) * 100) + '%';
          }
          files.push(new File(parts, n.name, { type: n.mime || 'application/octet-stream', lastModified: (n.taken_at || n.updated_at) * 1000 }));
        }
      } catch (e) {
        if (e.name !== 'AbortError') msg.textContent = e.message;
        return;
      }
      if (!navigator.canShare({ files })) { msg.textContent = 'Perangkat ini tidak mendukung menyimpan file jenis ini. Gunakan Unduh.'; return; }
      bar.style.width = '100%';
      msg.textContent = `Siap: ${files.length} file.`;
      btn.disabled = false;
      btn.onclick = async () => {
        try { await navigator.share({ files }); done(true); clearSel(); }
        catch (e) { if (e.name !== 'AbortError') toast('Gagal: ' + e.message); }
      };
    },
  }).then(() => ctl.abort());
}

// ================= BACKUP iPHONE (Pintasan) =================
async function renderBackup() {
  const view = $('#view');
  const origin = location.origin;
  view.innerHTML = `<div class="toolbar"><h1 class="page-title">Backup otomatis iPhone</h1></div>
    <div class="bk">
      <div class="bk-card bk-status" id="bk-status"><div class="spinner sm"></div></div>

      <div class="bk-card">
        <h3><span class="bk-n">1</span> Token pribadi</h3>
        <p>Token dipakai aplikasi <b>Pintasan</b> untuk mengirim foto ke iDrive. Token hanya bisa <b>mengunggah backup</b> — tidak bisa membuka atau menghapus file Anda.</p>
        <div id="bk-tokens"></div>
        <button class="btn tonal" data-new-token>${ic('add', 'sm')} Buat token baru</button>
        <div id="bk-newtoken"></div>
      </div>

      <div class="bk-card">
        <h3><span class="bk-n">2</span> Buat pintasan di iPhone</h3>
        <p>Buka aplikasi <b>Pintasan</b> (Shortcuts) → tab <b>Pintasan</b> → <b>+</b>. Beri nama <b>Backup iDrive</b>, lalu tambahkan tindakan berikut berurutan:</p>
        <ol class="bk-steps">
          <li><b>Cari Foto</b> <i>(Find Photos)</i><br>Tambah filter: <b>Tanggal Diambil</b> · <b>dalam yang terakhir</b> · <b>7 hari</b>. Urutkan: <b>Tanggal Diambil</b>, <b>Terlama Dahulu</b>.</li>
          <li><b>Ulangi dengan Setiap</b> <i>(Repeat with Each)</i> — item: <b>Foto</b>.</li>
          <li>Di dalam pengulangan, <b>Dapatkan Isi URL</b> <i>(Get Contents of URL)</i>. Isi URL dengan teks ini lalu sisipkan variabel di tanda ▢:
            <div class="bk-copy"><code>${esc(origin)}/api/backup/check?name=▢&taken=▢</code><button class="btn ghost" data-copy="${esc(origin)}/api/backup/check?name=">Salin awal</button></div>
            ▢ pertama: <b>Item Pengulangan</b> → ketuk → pilih <b>Nama</b>.<br>
            ▢ kedua: <b>Item Pengulangan</b> → <b>Tanggal Diambil</b> → <b>Format Tanggal: ISO 8601</b> (aktifkan <i>Sertakan Waktu</i>).<br>
            Ketuk <b>Tampilkan Lainnya</b> → <b>Header</b> → tambah: kunci <code>Authorization</code>, nilai <code class="bk-auth">Bearer &lt;token&gt;</code>.</li>
          <li><b>Jika</b> <i>(If)</i> <b>Isi URL</b> <b>adalah</b> <code>baru</code>:</li>
          <li>&nbsp;&nbsp;<b>Dapatkan Isi URL</b> lagi dengan URL:
            <div class="bk-copy"><code>${esc(origin)}/api/backup/upload?name=▢&taken=▢</code><button class="btn ghost" data-copy="${esc(origin)}/api/backup/upload?name=">Salin awal</button></div>
            Variabel ▢ sama seperti langkah 3. <b>Metode: POST</b>. Header <code>Authorization</code> sama. <b>Isi Permintaan: File</b> → <b>Item Pengulangan</b>.</li>
          <li><b>Akhiri Jika</b>, lalu <b>Akhiri Pengulangan</b> (otomatis dibuat).</li>
        </ol>
        <p class="hint">Jalankan pintasan sekali secara manual dan izinkan akses Foto. Foto masuk ke folder <b>Kamera iPhone / TAHUN-BULAN</b> dan langsung muncul di tab <b>Foto</b>. Foto yang sudah di-backup otomatis dilewati.</p>
      </div>

      <div class="bk-card">
        <h3><span class="bk-n">3</span> Jalankan otomatis</h3>
        <p>Di Pintasan → tab <b>Otomasi</b> → <b>+</b> → pilih salah satu:</p>
        <ul class="bk-steps">
          <li><b>Pengisi Daya</b> → <i>Terhubung</i> — backup tiap kali HP di-charge, atau</li>
          <li><b>Waktu</b> → mis. <i>02.00 setiap hari</i>.</li>
        </ul>
        <p>Pilih <b>Jalankan Segera</b> (matikan <i>Beri Tahu Saat Dijalankan</i>), lalu pilih pintasan <b>Backup iDrive</b>.</p>
      </div>

      <div class="bk-card">
        <h3>Tips</h3>
        <ul class="bk-steps">
          <li><b>Backup foto lama:</b> ubah filter langkah 1 menjadi 365 hari (atau hapus filter), jalankan manual sambil di-charge & tersambung Wi-Fi, lalu kembalikan ke 7 hari.</li>
          <li><b>Video di atas 100 MB</b> tidak bisa lewat pintasan (batas Cloudflare). Unggah lewat tombol <b>+</b> di iDrive — upload di aplikasi tidak dibatasi.</li>
          <li>Kalau HP hilang, hapus tokennya di atas agar pintasan tidak bisa mengunggah lagi.</li>
        </ul>
      </div>
    </div>`;
  view.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => copyText(b.dataset.copy)));
  $('[data-new-token]', view).onclick = async () => {
    const name = await prompt({ title: 'Token baru', label: 'Nama perangkat', value: 'iPhone', ok: 'Buat' });
    if (!name) return;
    try {
      const d = await api('/tokens', { method: 'POST', body: { name } });
      const auth = 'Bearer ' + d.token;
      $('#bk-newtoken').innerHTML = `<div class="bk-new">
        <b>Token “${esc(d.name)}” dibuat.</b> Salin sekarang — token hanya ditampilkan sekali.
        <div class="bk-copy"><code>${esc(auth)}</code><button class="btn primary" data-copy-auth>${ic('copy', 'sm')} Salin</button></div>
        <span class="hint">Tempel sebagai nilai header <code>Authorization</code> di langkah 3 dan 5.</span></div>`;
      $('[data-copy-auth]').onclick = () => copyText(auth);
      view.querySelectorAll('.bk-auth').forEach((c) => (c.textContent = auth));
      loadTokens();
    } catch (e) { fail(e); }
  };
  loadTokens();
  try {
    const s = await api('/backup/status');
    $('#bk-status').innerHTML = `${ic('backup')}<div><b>${s.count.toLocaleString('id-ID')} foto & video</b> sudah di-backup dari iPhone<br>
      <span class="hint">${s.last ? 'Terakhir: ' + fmtFull(s.last) : 'Belum pernah — ikuti langkah di bawah.'}</span></div>`;
  } catch { $('#bk-status').remove(); }
}

async function loadTokens() {
  const box = $('#bk-tokens');
  if (!box) return;
  try {
    const { tokens } = await api('/tokens');
    box.innerHTML = tokens.length ? tokens.map((t) => `<div class="bk-token">${ic('lock', 'sm')}<div class="m"><b>${esc(t.name)}</b>
      <span class="hint">Dibuat ${fmtDate(t.created_at)} · ${t.last_used_at ? 'terakhir dipakai ' + fmtDate(t.last_used_at) : 'belum dipakai'}</span></div>
      <button class="btn ghost" data-del-token="${t.id}" style="color:var(--danger)">Hapus</button></div>`).join('') : '';
    box.querySelectorAll('[data-del-token]').forEach((b) => (b.onclick = async () => {
      if (!(await confirmDlg({ title: 'Hapus token?', text: 'Pintasan yang memakai token ini tidak akan bisa mengunggah lagi.', ok: 'Hapus', danger: true }))) return;
      try { await api('/tokens/' + b.dataset.delToken, { method: 'DELETE' }); loadTokens(); } catch (e) { fail(e); }
    }));
  } catch (e) { box.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch {
    const ta = h('<textarea style="position:fixed;opacity:0"></textarea>');
    ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast('Disalin');
}

// ================= PROFILE =================
async function refreshMe() {
  try {
    S.me = await api('/me');
    const s = $('.sidebar .storage');
    if (s) s.outerHTML = storageHTML();
  } catch { /* */ }
}

function groupBadge(u) {
  const sa = u.access === 'super_admin';
  return `<span class="gbadge ${sa ? 'sa' : ''}">${sa ? ic('shield') : ic('people')}<span class="code">${esc(u.group_code)}</span> · ${esc(u.group_name)}</span>`;
}

function profileSheet(anchor) {
  const me = S.me;
  const scrim = h(`<div class="scrim"><div class="sheet">
    <div class="grip"></div>
    <div class="profile"><div class="avatar lg">${esc(me.username[0])}</div>
      <div class="nm">${esc(me.username)}</div>
      ${me.email ? `<div class="em">${esc(me.email)}</div>` : ''}
      ${groupBadge(me)}
    </div>
    ${storageHTML()}
    <hr>
    <div data-items></div>
  </div></div>`);
  const items = [
    !isStandalone() && { icon: 'install', label: 'Instal aplikasi', fn: installApp },
    me.is_admin && { icon: 'shield', label: 'Kelola pengguna & grup', fn: () => go('/admin') },
    { icon: 'backup', label: 'Backup otomatis iPhone', fn: () => go('/backup') },
    { icon: 'trash', label: 'Sampah', fn: () => go('/trash'), cls: 'd-hide' },
    { icon: 'lock', label: 'Ganti password', fn: changePassword },
    { icon: 'logout', label: 'Keluar', fn: logout, danger: true },
  ].filter(Boolean);
  const box = $('[data-items]', scrim);
  for (const it of items) {
    const b = h(`<button class="mi ${it.danger ? 'danger' : ''} ${it.cls || ''}">${ic(it.icon)}<span>${esc(it.label)}</span></button>`);
    b.onclick = () => thenRun(it.fn);
    box.appendChild(b);
  }
  scrim.onclick = (e) => { if (e.target === scrim) closeOverlayFor(scrim); };
  pushOverlay(scrim);
  refreshMe();
}

async function logout() {
  try { await api('/logout', { method: 'POST' }); } catch { /* */ }
  S.me = null;
  history.replaceState({}, '', '/');
  renderLogin();
}

function changePassword() {
  dialog(`<h2>Ganti password</h2><form>
    <div class="field"><label>Password lama</label><input class="input" type="password" name="old" autocomplete="current-password" required></div>
    <div class="field"><label>Password baru</label><input class="input" type="password" name="nw" autocomplete="new-password" minlength="6" required></div>
    <div class="field"><label>Ulangi password baru</label><input class="input" type="password" name="nw2" autocomplete="new-password" required></div>
    <div class="err"></div>
    <div class="actions"><button type="button" class="btn ghost" data-cancel>Batal</button><button class="btn primary">Simpan</button></div></form>`,
  {
    onMount(el, done) {
      const f = $('form', el);
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (f.nw.value !== f.nw2.value) { $('.err', f).textContent = 'Password baru tidak sama'; return; }
        try { await api('/me/password', { method: 'PUT', body: { old_password: f.old.value, new_password: f.nw.value } }); toast('Password diganti'); done(true); }
        catch (err) { $('.err', f).textContent = err.message; }
      };
    },
  });
}

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function installApp() {
  const p = S.installPrompt;
  if (p) {
    p.prompt();
    const r = await p.userChoice;
    S.installPrompt = null;
    if (r.outcome === 'accepted') { toast('iDrive sedang diinstal…'); updateInstallUI(); }
    return;
  }
  // Browser tidak menyediakan dialog instal otomatis (Safari iOS, Firefox, atau Chrome belum siap)
  const ua = navigator.userAgent;
  let steps;
  if (isIOS()) {
    steps = `<li>Buka halaman ini di <b>Safari</b>.</li>
      <li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas) di bawah layar.</li>
      <li>Gulir lalu pilih <b>Tambah ke Layar Utama</b>, kemudian ketuk <b>Tambah</b>.</li>`;
  } else if (/SamsungBrowser/i.test(ua)) {
    steps = `<li>Ketuk menu <b>☰</b> di kanan bawah.</li><li>Pilih <b>Tambahkan halaman ke</b> → <b>Layar Utama</b>.</li>`;
  } else if (/Android/i.test(ua)) {
    steps = `<li>Buka halaman ini di <b>Chrome</b>.</li>
      <li>Ketuk menu <b>⋮</b> di kanan atas.</li>
      <li>Pilih <b>Instal aplikasi</b> (atau <b>Tambahkan ke layar utama</b>), lalu <b>Instal</b>.</li>`;
  } else {
    steps = `<li>Di Chrome atau Edge, klik ikon <b>Instal</b> (monitor dengan panah) di ujung kanan kolom alamat.</li>
      <li>Atau buka menu <b>⋮</b> → <b>Simpan dan bagikan</b> / <b>Aplikasi</b> → <b>Instal iDrive</b>.</li>`;
  }
  dialog(`<div style="display:flex;gap:14px;align-items:center;margin-bottom:14px"><img src="/icons/icon.svg" alt="" style="width:52px;height:52px"><h2 style="margin:0">Instal iDrive</h2></div>
    <p>Pasang iDrive di layar utama agar terbuka seperti aplikasi biasa — layar penuh, tanpa kolom alamat.</p>
    <ol style="margin:0 0 6px;padding-left:20px;line-height:1.7">${steps}</ol>
    <div class="actions"><button class="btn primary" data-cancel>Mengerti</button></div>`);
}

/** Tampilkan / sembunyikan semua tombol instal sesuai status. */
function updateInstallUI() {
  const show = !isStandalone();
  document.querySelectorAll('[data-install]').forEach((el) => (el.hidden = !show));
  const banner = $('.install-banner');
  if (banner) banner.hidden = !show || localStorage.getItem('installDismissed') === '1';
}
function installBannerHTML() {
  return `<div class="install-banner" hidden>
    <img src="/icons/icon.svg" alt="">
    <div class="ib-t"><b>Instal iDrive</b><span>Buka lebih cepat langsung dari layar utama</span></div>
    <button class="btn primary" data-install-go>Instal</button>
    <button class="icon-btn" data-install-x aria-label="Tutup">${ic('close', 'sm')}</button>
  </div>`;
}

// ================= ADMIN =================
let ADM = { users: [], groups: [] };

async function renderAdmin() {
  const view = $('#view');
  if (!S.me.is_admin) { view.innerHTML = '<div class="empty"><h3>Khusus Super Admin</h3></div>'; return; }
  const tab = S.route.tab === 'groups' ? 'groups' : 'users';
  view.innerHTML = `<div class="toolbar"><h1 class="page-title">Kelola Pengguna</h1>
      <button class="btn primary" data-add>${ic(tab === 'users' ? 'personAdd' : 'add', 'sm')} ${tab === 'users' ? 'Pengguna' : 'Grup'}</button></div>
    <div class="tabs"><button class="${tab === 'users' ? 'on' : ''}" data-tab="users">Pengguna</button><button class="${tab === 'groups' ? 'on' : ''}" data-tab="groups">Grup & Akses</button></div>
    <div id="adm">${skeletonHTML()}</div>`;
  view.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => go('/admin' + (b.dataset.tab === 'groups' ? '?tab=groups' : ''), true)));
  $('[data-add]', view).onclick = () => (tab === 'users' ? userDialog() : groupDialog());
  try {
    const [u, g] = await Promise.all([api('/admin/users'), api('/admin/groups')]);
    ADM = { users: u.users, groups: g.groups };
  } catch (e) { $('#adm').innerHTML = `<div class="empty"><h3>Gagal memuat</h3><p>${esc(e.message)}</p></div>`; return; }
  const box = $('#adm');
  if (tab === 'users') {
    box.innerHTML = `<div class="cards">${ADM.users.map((u) => `<div class="ucard" data-uid="${u.id}">
        <div class="avatar">${esc(u.username[0])}</div>
        <div class="m"><div class="n">${esc(u.username)}${u.id === S.me.id ? ' <span class="hint">(Anda)</span>' : ''}</div>
          <div class="s">${esc(u.email || 'tanpa email')}</div>
          <div class="s" style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">${groupBadge(u)}<span>${fmtSize(u.used)}${u.quota_bytes ? ' / ' + fmtSize(u.quota_bytes) : ''}</span></div></div>
        ${ic('chevR')}
      </div>`).join('')}</div>`;
    box.querySelectorAll('[data-uid]').forEach((c) => (c.onclick = () => userDialog(ADM.users.find((u) => u.id == c.dataset.uid))));
  } else {
    box.innerHTML = `<div class="hint" style="padding:0 24px 12px">Setiap pengguna masuk ke satu grup. Akses <b>Super Admin</b> = akses penuh termasuk mengelola pengguna & grup. Akses <b>User</b> = mengelola folder dan file miliknya sendiri.</div>
      <div class="cards">${ADM.groups.map((g) => `<div class="ucard" data-gid="${g.id}">
        <div class="gcode code ${g.access === 'super_admin' ? 'sa' : ''}">${esc(g.code)}</div>
        <div class="m"><div class="n">${esc(g.name)}</div>
          <div class="s">${g.access === 'super_admin' ? 'Super Admin · akses penuh' : 'User biasa'} · ${g.members} anggota</div></div>
        ${ic('chevR')}</div>`).join('')}</div>`;
    box.querySelectorAll('[data-gid]').forEach((c) => (c.onclick = () => groupDialog(ADM.groups.find((g) => g.id == c.dataset.gid))));
  }
}

function genPassword() {
  const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(12)), (x) => a[x % a.length]).join('');
}

function userDialog(u) {
  const edit = !!u;
  const groupOpts = ADM.groups.map((g) => `<option value="${g.id}" ${u ? (u.group_id === g.id ? 'selected' : '') : g.access === 'user' && !ADM.groups.some((x) => x.access === 'user' && x.id < g.id) ? 'selected' : ''}>${esc(g.code)} — ${esc(g.name)} (${g.access === 'super_admin' ? 'Super Admin' : 'User'})</option>`).join('');
  const quotaGb = u && u.quota_bytes ? +(u.quota_bytes / 1024 ** 3).toFixed(2) : '';
  dialog(`<h2>${edit ? 'Edit pengguna' : 'Tambah pengguna'}</h2><form autocomplete="off">
    <div class="field"><label>Username</label><input class="input" name="username" value="${esc(u?.username || '')}" ${edit ? 'disabled' : 'required'} autocapitalize="none" spellcheck="false" placeholder="mis. budi.santoso"></div>
    <div class="field"><label>Email</label><input class="input" name="email" type="email" value="${esc(u?.email || '')}" placeholder="nama@email.com"></div>
    <div class="field"><label>Grup</label><select class="input" name="group">${groupOpts}</select></div>
    <div class="field"><label>${edit ? 'Reset password (kosongkan bila tidak diubah)' : 'Password'}</label>
      <div class="input-row"><input class="input" name="password" ${edit ? '' : 'required minlength="6"'} autocomplete="new-password"><button type="button" class="btn tonal" data-gen>Acak</button></div></div>
    <div class="field"><label>Kuota (GB)</label><input class="input" name="quota" type="number" min="0" step="0.5" value="${quotaGb}" placeholder="Kosong = tanpa batas"></div>
    <div class="err"></div>
    <div class="actions">${edit && u.id !== S.me.id ? '<button type="button" class="btn ghost" data-del style="color:var(--danger)">Hapus</button><span style="flex:1"></span>' : ''}
      <button type="button" class="btn ghost" data-cancel>Batal</button><button class="btn primary">${edit ? 'Simpan' : 'Buat akun'}</button></div>
  </form>`, {
    onMount(el, done) {
      const f = $('form', el);
      $('[data-gen]', el).onclick = () => { f.password.value = genPassword(); f.password.type = 'text'; };
      const del = $('[data-del]', el);
      del && (del.onclick = async () => {
        if (!(await confirmDlg({ title: `Hapus ${u.username}?`, text: 'Akun beserta SEMUA file miliknya akan dihapus permanen.', ok: 'Hapus akun', danger: true }))) return;
        try { await api('/admin/users/' + u.id, { method: 'DELETE' }); toast('Akun dihapus'); closeOverlayFor(el); renderAdmin(); } catch (e) { fail(e); }
      });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const q = f.quota.value === '' ? 0 : +f.quota.value;
        try {
          if (edit) {
            await api('/admin/users/' + u.id, { method: 'PATCH', body: { email: f.email.value.trim(), group_id: +f.group.value, quota_gb: q, password: f.password.value || null } });
            toast('Pengguna diperbarui');
          } else {
            await api('/admin/users', { method: 'POST', body: { username: f.username.value.trim(), email: f.email.value.trim() || null, password: f.password.value, group_id: +f.group.value, quota_gb: q || null } });
            toast(`Akun ${f.username.value.trim()} dibuat`);
          }
          done(true);
          if (edit && u.id === S.me.id) await refreshMe();
          renderAdmin();
        } catch (err) { $('.err', f).textContent = err.message; }
      };
    },
  });
}

function groupDialog(g) {
  const edit = !!g;
  dialog(`<h2>${edit ? 'Edit grup' : 'Grup baru'}</h2><form autocomplete="off">
    <div class="field"><label>Kode grup</label><input class="input code" name="code" value="${esc(g?.code || '')}" required maxlength="20" placeholder="mis. KEU" style="text-transform:uppercase"></div>
    <div class="field"><label>Nama grup</label><input class="input" name="name" value="${esc(g?.name || '')}" placeholder="mis. Tim Keuangan"></div>
    <div class="field"><label>Level akses</label><select class="input" name="access">
      <option value="user" ${g?.access !== 'super_admin' ? 'selected' : ''}>User — kelola folder & file sendiri</option>
      <option value="super_admin" ${g?.access === 'super_admin' ? 'selected' : ''}>Super Admin — akses penuh</option></select></div>
    <div class="err"></div>
    <div class="actions">${edit ? '<button type="button" class="btn ghost" data-del style="color:var(--danger)">Hapus</button><span style="flex:1"></span>' : ''}
      <button type="button" class="btn ghost" data-cancel>Batal</button><button class="btn primary">${edit ? 'Simpan' : 'Buat grup'}</button></div>
  </form>`, {
    onMount(el, done) {
      const f = $('form', el);
      const del = $('[data-del]', el);
      del && (del.onclick = async () => {
        if (!(await confirmDlg({ title: `Hapus grup ${g.code}?`, text: 'Grup hanya bisa dihapus bila tidak memiliki anggota.', ok: 'Hapus', danger: true }))) return;
        try { await api('/admin/groups/' + g.id, { method: 'DELETE' }); toast('Grup dihapus'); closeOverlayFor(el); renderAdmin(); } catch (e) { fail(e); }
      });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const body = { code: f.code.value.trim(), name: f.name.value.trim(), access: f.access.value };
        try {
          await api('/admin/groups' + (edit ? '/' + g.id : ''), { method: edit ? 'PATCH' : 'POST', body });
          toast(edit ? 'Grup diperbarui' : 'Grup dibuat');
          done(true);
          await refreshMe();
          renderAdmin();
        } catch (err) { $('.err', f).textContent = err.message; }
      };
    },
  });
}

// ================= PUBLIC SHARE PAGE =================
async function renderPublic(r) {
  $('#app').innerHTML = `<div class="main pub"><div class="pub-top"><img src="/icons/icon.svg" alt=""><span class="brand">iDrive</span>
    <a class="btn ghost" href="/">Masuk</a></div><div id="view"><div class="boot" style="height:50vh"><div class="spinner"></div></div></div></div>`;
  let d;
  try { d = await api(`/public/${r.token}` + (r.folder ? '?folder=' + encodeURIComponent(r.folder) : '')); }
  catch (e) {
    $('#view').innerHTML = `<div class="empty"><h3>Link tidak tersedia</h3><p>${esc(e.message)}</p></div>`;
    return;
  }
  const view = $('#view');
  const cur = d.current;
  if (!cur.is_dir) {
    const t = ftype(cur);
    let pv = ficonHTML(cur, 'ficon', false);
    if (t.kind === 'image') pv = `<img src="${contentUrl(cur)}" alt="">`;
    else if (t.kind === 'video') pv = `<video controls playsinline preload="metadata" src="${contentUrl(cur)}"></video>`;
    view.innerHTML = `<div class="pub-file"><div class="pv">${pv}</div><h2>${esc(cur.name)}</h2><p>${esc(t.label)} · ${fmtSize(cur.size)}</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        ${t.kind ? `<button class="btn tonal" data-open>${ic('openNew', 'sm')} Pratinjau</button>` : ''}
        <a class="btn primary" href="${contentUrl(cur, true)}" download>${ic('download', 'sm')} Unduh</a></div></div>`;
    const o = $('[data-open]', view);
    o && (o.onclick = () => openViewer(cur, [cur]));
    return;
  }
  S.route = { view: 'public' };
  S.items = d.items;
  S.selected.clear();
  const crumbs = d.path;
  view.innerHTML = `<div class="toolbar"><nav class="crumbs">${crumbs.map((c, i) => `${i ? `<span class="sep">${ic('chevR')}</span>` : ''}<button data-f="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</nav>
      <button class="btn tonal" data-zip>${ic('download', 'sm')} <span class="d-only">Unduh semua</span><span class="d-hide">ZIP</span></button>
      <button class="icon-btn" data-t="layout">${ic(S.layout === 'list' ? 'gridV' : 'listV')}</button></div>
    <div id="items"></div>`;
  view.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => go(`/s/${r.token}` + (b.dataset.f === d.root.id ? '' : '?f=' + b.dataset.f))));
  $('[data-zip]', view).onclick = () => download(cur);
  $('[data-t="layout"]', view).onclick = (e) => {
    S.layout = S.layout === 'list' ? 'grid' : 'list'; localStorage.setItem('layout', S.layout);
    e.currentTarget.innerHTML = ic(S.layout === 'list' ? 'gridV' : 'listV'); renderItems();
  };
  renderItems();
}

// ================= BOOT =================
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installPrompt = e; updateInstallUI(); });
addEventListener('appinstalled', () => { S.installPrompt = null; localStorage.setItem('installDismissed', '1'); updateInstallUI(); toast('iDrive terpasang di layar utama'); });
matchMedia('(display-mode: standalone)').addEventListener?.('change', updateInstallUI);
function offlineBadge() {
  let b = $('.offline');
  if (navigator.onLine) { b && b.remove(); return; }
  if (!b) document.body.appendChild(h('<div class="offline">Offline — tidak ada koneksi</div>'));
}
addEventListener('online', () => { offlineBadge(); refresh(); });
addEventListener('offline', offlineBadge);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlays.length && !overlays[overlays.length - 1].el.classList.contains('viewer')) { closeOverlay(); return; }
  if (e.key === 'Escape' && !overlays.length && S.selected.size) clearSel();
  if (e.key === '/' && !overlays.length && document.activeElement.tagName !== 'INPUT') { const q = $('.search input'); if (q) { e.preventDefault(); q.focus(); } }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.me && !overlays.length && !U.active) refresh(); });

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded || U.active || overlays.length) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('/sw.js').then((r) => r.update()).catch(() => {});
}
bindPickers();
offlineBadge();
route();
