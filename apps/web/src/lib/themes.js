export const THEME_STORAGE_KEY = 'achan-theme';

export const DEFAULT_THEME = 'bien';

export const THEMES = [
  {
    id: 'dat',
    label: 'Hổ phách',
    hint: 'Vàng hổ phách, nền sáng trung tính',
    swatch: ['#E89A00', '#FFF3DC', '#F8FAFC'],
  },
  {
    id: 'bien',
    label: 'Biển xanh',
    hint: 'Xanh biển, sạch và rõ ràng',
    swatch: ['#315CCB', '#E9EFFC', '#F8FAFC'],
  },
  {
    id: 'dao',
    label: 'Đào',
    hint: 'Hồng đào, mềm và nổi bật',
    swatch: ['#C42A5C', '#FDE8EE', '#F8FAFC'],
  },
  {
    id: 'tim',
    label: 'Tím',
    hint: 'Tím dịu, đậm chất Achan',
    swatch: ['#6E48F0', '#EFEAFE', '#F8FAFC'],
  },
  {
    id: 'rung',
    label: 'Rừng xanh',
    hint: 'Xanh lá, tĩnh và dễ chịu',
    swatch: ['#1E8049', '#E6F4EB', '#F8FAFC'],
  },
  {
    id: 'toi',
    label: 'Nền tối',
    hint: 'Nền đen, chữ sáng, đỡ mỏi mắt',
    swatch: ['#F2A81C', '#121212', '#1C1C1C'],
    dark: true,
  },
];

export const getTheme = (id) =>
  THEMES.find((theme) => theme.id === id) ??
  THEMES.find((theme) => theme.id === DEFAULT_THEME);
