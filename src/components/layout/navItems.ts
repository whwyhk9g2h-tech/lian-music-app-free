import type { IconName } from '@/components/ui/Icon';

export const navItems: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/search', label: 'Suche', icon: 'search' },
  { to: '/library', label: 'Bibliothek', icon: 'library' },
];
