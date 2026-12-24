import React from 'react';
import { Radio, Activity, Cpu, List, BarChart3, Settings, X, Server } from 'lucide-react';
import { ActiveScreen } from '../types';

interface SidebarProps { activeScreen: ActiveScreen; onSelectScreen: (screen: ActiveScreen) => void; onOpenModal: (modalName: 'deploy' | 'logs' | 'hardware' | 'security' | 'support' | 'docs') => void; mobileOpen?: boolean; onCloseMobile?: () => void; }

export const Sidebar: React.FC<SidebarProps> = ({ activeScreen, onSelectScreen, onOpenModal, mobileOpen = false, onCloseMobile }) => {
  const nav = [
    ['dashboard', 'Dashboard', Radio],
    ['devices', 'Devices', Server],
    ['activity', 'Activity', List],
    ['performance', 'Performance', BarChart3],
    ['benchmarks', 'Benchmarks', Activity],
  ] as const;
  return <>
    {mobileOpen && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" onClick={onCloseMobile} />}
    <aside className={`fixed left-0 top-0 h-full w-[252px] bg-[#161d1b] border-r border-[#3c4a46] z-40 flex flex-col py-5 transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
      <div className="px-5 flex items-center justify-between mb-7">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#57f1db]/10 border border-[#57f1db]/30 flex items-center justify-center text-[#57f1db]"><Radio className="w-5 h-5" /></div>
          <div><h1 className="text-2xl font-semibold tracking-tight text-[#57f1db]">EDDIE</h1><p className="text-[9px] font-bold tracking-[0.16em] text-[#859490] uppercase">Edge Voice Intelligence</p></div>
        </div>
        <button onClick={onCloseMobile} className="lg:hidden text-[#bacac5] p-1"><X className="w-5 h-5" /></button>
      </div>
      <div className="mx-5 h-px bg-[#3c4a46] mb-4" />
      <nav className="px-3 space-y-1" aria-label="Main navigation">
        {nav.map(([id, label, Icon]) => <button key={id} onClick={() => { onSelectScreen(id); onCloseMobile?.(); }} className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition ${activeScreen === id ? 'bg-[#57f1db]/10 text-[#57f1db] border border-[#57f1db]/15' : 'text-[#bacac5] hover:text-[#dde4e1] hover:bg-[#2f3634]/40'}`}><Icon className="w-4 h-4" /><span>{label}</span></button>)}
      </nav>
      <div className="mt-auto px-3 space-y-1">
        <button onClick={() => onOpenModal('hardware')} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-[#bacac5] hover:text-[#dde4e1] hover:bg-[#2f3634]/40"><Cpu className="w-4 h-4" />Hardware</button>
        <button onClick={() => onOpenModal('security')} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-[#bacac5] hover:text-[#dde4e1] hover:bg-[#2f3634]/40"><Settings className="w-4 h-4" />Settings</button>
        <div className="h-px bg-[#3c4a46] my-3" />
        <button onClick={() => onOpenModal('logs')} className="w-full text-left px-3.5 py-2 text-[11px] font-mono text-[#859490] hover:text-[#57f1db]">Open system logs →</button>
      </div>
    </aside>
  </>;
};
