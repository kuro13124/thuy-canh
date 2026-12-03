import {icon} from './icons.js';
import {ROOM_ZOOM_MIN,ROOM_ZOOM_MAX} from './room-zoom.js';

const zoomNumber=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});

export function zoomControl(recenter=false){
  return `<details class="room-lens">
    <summary aria-label="Chỉnh mức zoom" title="Chỉnh mức zoom">${icon('Search',16)}<span data-zoom-value>1×</span></summary>
    <div class="room-lens-panel">
      <div class="room-lens-heading"><b>Góc nhìn</b><button type="button" data-act="studio-zoom-reset" title="Về mức zoom 1×">Về 1×</button></div>
      <input type="range" data-room-zoom min="${ROOM_ZOOM_MIN}" max="${ROOM_ZOOM_MAX}" step=".01" value="1" aria-label="Mức zoom của phòng">
      <button type="button" data-act="studio-zoom-lock" aria-pressed="false">${icon('LockKeyhole',16)}<span>Khóa làm mặc định</span></button>
      ${recenter?`<button type="button" data-act="reset">${icon('RotateCcw',16)} Về cửa phòng</button>`:''}
    </div></details>`;
}

export function showRoomZoom(preference,root=document){
  const label=zoomNumber.format(preference.value)+'×';
  for(const control of root.querySelectorAll('.room-lens')){
    const value=control.querySelector('[data-zoom-value]');
    if(value.textContent!==label)value.textContent=label;
    const slider=control.querySelector('[data-room-zoom]');
    slider.value=String(preference.value);
    slider.setAttribute('aria-valuetext',label);
    slider.disabled=preference.locked;
    control.querySelector('[data-act="studio-zoom-reset"]').disabled=preference.locked;
    const lock=control.querySelector('[data-act="studio-zoom-lock"]');
    lock.setAttribute('aria-pressed',String(preference.locked));
    lock.querySelector('span').textContent=preference.locked?'Mở khóa zoom':'Khóa làm mặc định';
  }
}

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
      <button class="guide-control" data-act="studio-weather"><span class="control-disc">${icon('Clock',20)}</span><span>Thời tiết và mùa</span></button>
      <label class="volume-control" for="studio-volume"><span>Âm lượng</span><output for="studio-volume">${volume}%</output>
        <input id="studio-volume" type="range" min="0" max="100" step="1" value="${volume}" style="--level:${volume}%">
      </label>
      <button class="save-control" data-act="export"><span class="control-disc">${icon('Upload',19)}</span><span>Xuất bản lưu</span></button>
      <button class="save-control" data-act="import"><span class="control-disc">${icon('Download',19)}</span><span>Nhập bản lưu</span></button>
    </div>`;
}
