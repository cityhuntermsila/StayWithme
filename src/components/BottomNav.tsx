import React from 'react';
import { Home, MessageSquare, PhoneCall, TrendingUp } from 'lucide-react';
import { AppScreen } from '../types';

interface BottomNavProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeScreen, onNavigate }) => {
  const tabs: Array<{
    id: AppScreen;
    label: string;
    icon: React.FC<{ className?: string }>;
    isUrgent?: boolean;
  }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'companion', label: 'المرافق', icon: MessageSquare },
    { id: 'journal', label: 'السجلّ', icon: TrendingUp },
    { id: 'sos', label: 'الطوارئ', icon: PhoneCall, isUrgent: true },
  ];

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="sticky bottom-0 z-30 w-full bg-[var(--c-nav)]/95 backdrop-blur-md border-t border-[var(--c-border)] px-2 py-1.5"
    >
      <div className="grid grid-cols-4 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeScreen === tab.id;
          const colorClass = tab.isUrgent
            ? isActive
              ? 'text-[#B83B14] font-bold'
              : 'text-[#B83B14]/85 hover:text-[#B83B14] font-medium'
            : isActive
              ? 'text-[var(--c-accent)] font-bold'
              : 'text-[var(--c-muted)] hover:text-[var(--c-ink)] font-medium';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-accent)] ${colorClass} ${
                isActive ? (tab.isUrgent ? 'bg-[#FCE7DF]' : 'bg-[var(--c-soft)]') : ''
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-xs leading-none whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
