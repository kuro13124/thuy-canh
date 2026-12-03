import {
  Anchor, ArrowLeft, PackageOpen, ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, BookOpen, Box, Check,
  ChevronRight, CircleCheck, Clock, Coins, DatabaseBackup, Download, Droplet, Fish,
  Flame, Focus, Hand, HandCoins, HeartPulse, Layers, LockKeyhole, Maximize, Minus, MousePointer2,
  Orbit, Pencil, Plus, Rotate3d, RotateCcw, Save, Shell, ShoppingBag, SlidersHorizontal,
  Sprout, Search, Sun, Target, Trophy, Upload, Utensils, Volume2, VolumeX, Wallet, Waves, X,
} from 'lucide';

const icons = {
  Anchor, ArrowLeft, PackageOpen, ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, BookOpen, Box, Check,
  ChevronRight, CircleCheck, Clock, Coins, DatabaseBackup, Download, Droplet, Fish,
  Flame, Focus, Hand, HandCoins, HeartPulse, Layers, LockKeyhole, Maximize, Minus, MousePointer2,
  Orbit, Pencil, Plus, Rotate3d, RotateCcw, Save, Shell, ShoppingBag, SlidersHorizontal,
  Sprout, Search, Sun, Target, Trophy, Upload, Utensils, Volume2, VolumeX, Wallet, Waves, X,
};
export function icon(name, size = 20) {
  const nodes = icons[name];
  if (!nodes) return '';
  const shapes = nodes.map(([tag, attrs]) => '<'+tag+' '+Object.entries(attrs).map(([key,value]) => key+'="'+value+'"').join(' ')+'/>').join('');
  return '<svg class="icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+shapes+'</svg>';
}
export const brand = '<span class="brand-icon"><svg aria-hidden="true" viewBox="0 0 44 44" fill="none"><path d="M6.5 15.5 15 18.7C21.3 11 31.4 13.2 38.2 22c-6.7 9.3-17.1 11-23.2 3.2l-8.5 3.4 2.6-6.6z" fill="currentColor"/><path d="M19.3 16.6c1.4 1.8 1.9 4.1 1.8 6.1" stroke="#40E1BF" stroke-width="2.4" stroke-linecap="round"/><circle cx="30.4" cy="20.7" r="1.65" fill="#40E1BF"/><path d="m18.2 26.6 2.5 5.1 4.2-3.3" fill="currentColor"/></svg></span><span class="brand-word">Aqua<span>Save</span></span>';
