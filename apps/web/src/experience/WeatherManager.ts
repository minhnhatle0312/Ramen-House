const periods = [
  [0, 'Đêm muộn', '#182238', 0.46],
  [300, 'Bình minh', '#eeab86', 0.7],
  [480, 'Sáng sớm', '#fbe8cc', 0.95],
  [660, 'Buổi trưa', '#dce8e9', 1.16],
  [840, 'Buổi chiều', '#edc797', 0.98],
  [1020, 'Hoàng hôn', '#db7247', 0.78],
  [1110, 'Phố lên đèn', '#353354', 0.64],
  [1260, 'Cuối ngày', '#1b2a39', 0.54],
] as const;
export function localLight(now = new Date()) {
  const minutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 420) % 1440;
  const [, name, color, power] = periods.filter(([start]) => minutes >= start).at(-1)!;
  return { name, color, power };
}
export const skies = {
  auto: 'Theo mùa',
  none: 'Trời quang',
  sun: 'Nắng',
  cloud: 'Mây',
  drizzle: 'Mưa phùn',
  rain: 'Mưa lớn',
  wind: 'Mưa gió',
  fog: 'Sương',
  snow: 'Tuyết',
  blizzard: 'Bão tuyết',
  leaves: 'Lá phong',
  petals: 'Hoa anh đào',
  fireflies: 'Đom đóm',
  rainbow: 'Cầu vồng',
  wet: 'Sau mưa',
  glass: 'Mưa trên kính',
};
export function seasonalSky(month: number) {
  const theme = document.querySelector<HTMLElement>('[data-dining-theme]')?.dataset.diningTheme;
  const themes: Record<string, string> = {
    sakura: 'petals',
    autumn: 'leaves',
    winter: 'snow',
    matsuri: 'fireflies',
    dark: 'rain',
    light: 'sun',
    classic: 'none',
  };
  return (
    themes[theme ?? ''] ??
    (month < 2 || month === 11 ? 'snow' : month <= 4 ? 'petals' : month < 8 ? 'rain' : 'leaves')
  );
}
