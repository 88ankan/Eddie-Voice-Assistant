import React from 'react';
import { Menu, Wifi, CheckCircle2, AlertCircle, Loader2, Mic2 } from 'lucide-react';
import { ActiveScreen, ConnectionState, DataMode } from '../types';

interface Props { activeScreen: ActiveScreen; onSelectScreen: (s: ActiveScreen) => void; onToggleMobileMenu: () => void; isRealAudioActive: boolean; onToggleRealAudio: () => void; onOpenAudioSettings: () => void; deviceRssi?: number; connectionState?: ConnectionState; dataMode?: DataMode; lastUpdate?: Date | null; error?: string | null; }
export const TopAppBar: React.FC<Props> = ({ activeScreen, onSelectScreen, onToggleMobileMenu, isRealAudioActive, onToggleRealAudio, onOpenAudioSettings, deviceRssi, connectionState='demo', dataMode='demo', error }) => {
  const live = dataMode === 'live';
  const connected = connectionState === 'connected';
  const label = !live ? 'DEMO MODE' : connected ? 'EDDIE ONLINE' : connectionState === 'connecting' ? 'CONNECTING' : 'OFFLINE';
  return <header className="sticky top-0 z-20 bg-[#0e1513]/95 backdrop-blur border-b border-[#3c4a46]">
    <div className="h-16 px-4 md:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-4"><button onClick={onToggleMobileMenu} className="lg:hidden p-2 text-[#bacac5]"><Menu className="w-5 h-5" /></button>
        <nav className="hidden md:flex items-center gap-1">{[['dashboard','Live'],['devices','Devices'],['activity','Activity'],['performance','System'],['benchmarks','Benchmarks']].map(([id,label]) => <button key={id} onClick={() => onSelectScreen(id as ActiveScreen)} className={`px-3 py-2 text-xs font-semibold rounded-md ${activeScreen===id ? 'bg-[#57f1db]/10 text-[#57f1db]' : 'text-[#859490] hover:text-[#dde4e1]'}`}>{label}</button>)}</nav>
      </div>
      <div className="flex items-center gap-2">
        <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border font-mono text-[10px] ${connected ? 'text-[#4edea3] border-[#4edea3]/30 bg-[#4edea3]/5' : live ? 'text-[#ffd29f] border-[#ffd29f]/30' : 'text-[#ffd29f] border-[#ffd29f]/30 bg-[#ffd29f]/5'}`} title={error ?? label}>
          {connected ? <CheckCircle2 className="w-3 h-3"/> : live && connectionState==='connecting' ? <Loader2 className="w-3 h-3 animate-spin"/> : <AlertCircle className="w-3 h-3"/>}<span className="font-bold tracking-wider">{label}</span>{deviceRssi != null && <span className="text-[#859490]">· {deviceRssi} dBm</span>}
        </div>
        <button onClick={onToggleRealAudio} className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs ${isRealAudioActive ? 'border-[#57f1db]/50 text-[#57f1db] bg-[#57f1db]/10' : 'border-[#3c4a46] text-[#bacac5] hover:text-[#57f1db]'}`}><Mic2 className="w-3.5 h-3.5"/>{isRealAudioActive ? 'Mic active' : 'Mic demo'}</button>
        <button onClick={onOpenAudioSettings} className="hidden sm:block px-2.5 py-2 rounded-md border border-[#3c4a46] text-[#859490] hover:text-[#57f1db]">•••</button>
      </div>
    </div>
  </header>;
};
