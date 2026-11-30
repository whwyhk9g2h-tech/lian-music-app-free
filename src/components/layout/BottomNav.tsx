import { NavLink } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import { navItems } from './navItems';

export default function BottomNav() {
  return (
    <nav
      aria-label="Hauptnavigation"
      className="border-t border-ink-700 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {navItems.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors ${
                  isActive ? 'text-ember-400' : 'text-mist-500'
                }`
              }
            >
              <Icon name={item.icon} size={22} />
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
