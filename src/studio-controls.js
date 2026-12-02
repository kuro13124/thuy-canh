import {icon} from './icons.js';

export function studioControls(soundOn, volume, photo) {
  return `<header class="modal-heading"><h2 id="dialog-title">Điều khiển</h2></header>
    <div class="studio-menu-grid">
      <button class="sample-control" data-act="demo" aria-label="Xem hồ mẫu">
        <img src="${photo}" alt=""><span>Hồ mẫu</span>${icon('ArrowUpRight',16)}
      </button>
      <button class="sound-control" data-act="sound" role="switch" aria-label="Âm thanh hồ cá" aria-checked="${soundOn}">
        <span class="control-disc">${icon(soundOn?'Volume2':'VolumeX',20)}</span>
        <span>Âm thanh<small>${soundOn?'Đang bật':'Đang tắt'}</small></span>
      </button>
      <button class="guide-control" data-act="handbook"><span class="control-disc">${icon('BookOpen',20)}</span><span>Sổ tay nuôi cá</span></button>
      <label class="volume-control" for="studio-volume"><span>Âm lượng</span><output for="studio-volume">${volume}%</output>
        <input id="studio-volume" type="range" min="0" max="100" step="1" value="${volume}" style="--level:${volume}%">
      </label>
      <button class="save-control" data-act="export"><span class="control-disc">${icon('Upload',19)}</span><span>Xuất bản lưu</span></button>
      <button class="save-control" data-act="import"><span class="control-disc">${icon('Download',19)}</span><span>Nhập bản lưu</span></button>
    </div>`;
}
