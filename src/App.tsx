import React, { useEffect, useRef, useState } from 'react';
import { ActiveScreen } from './types';
import { useEdgeWake } from './hooks/useEdgeWake';
import { Sidebar } from './components/Sidebar';
import { TopAppBar } from './components/TopAppBar';
import { LiveDashboard } from './components/LiveDashboard';
import { Benchmarks } from './components/Benchmarks';
import { Modals } from './components/Modals';

export default function App() {
  const [activeScreen,setActiveScreen]=useState<ActiveScreen>('dashboard');
  const [mobileSidebarOpen,setMobileSidebarOpen]=useState(false);
  const [activeModal,setActiveModal]=useState<'deploy'|'logs'|'hardware'|'security'|'support'|'docs'|'audio'|null>(null);
  const [uptimeSeconds,setUptimeSeconds]=useState(0);
  const [isRealAudioActive,setIsRealAudioActive]=useState(false);
  const [realAudioLevel,setRealAudioLevel]=useState(0);
  const edge=useEdgeWake();
  const audioContextRef=useRef<AudioContext|null>(null); const streamRef=useRef<MediaStream|null>(null); const rafRef=useRef<number|null>(null);
  useEffect(()=>{const t=window.setInterval(()=>setUptimeSeconds(v=>v+1),1000);return()=>clearInterval(t)},[]);
  const toggleMic=async()=>{if(isRealAudioActive){streamRef.current?.getTracks().forEach(t=>t.stop());if(rafRef.current)cancelAnimationFrame(rafRef.current);audioContextRef.current?.close();setIsRealAudioActive(false);setRealAudioLevel(0);return;}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});streamRef.current=stream;const ctx=new AudioContext();audioContextRef.current=ctx;const analyser=ctx.createAnalyser();analyser.fftSize=128;ctx.createMediaStreamSource(stream).connect(analyser);setIsRealAudioActive(true);const buf=new Uint8Array(analyser.frequencyBinCount);const tick=()=>{analyser.getByteFrequencyData(buf);setRealAudioLevel(buf.reduce((a,b)=>a+b,0)/buf.length/255);rafRef.current=requestAnimationFrame(tick)};tick();}catch{edge.addLog('AUDIO','Browser microphone permission unavailable.','dim');}};
  const placeholder=(title:string,body:string)=><main className="flex-1 p-6 md:p-10 max-w-[1200px] w-full mx-auto"><div className="rounded-2xl border border-[#3c4a46] bg-[#161d1b] p-8"><p className="text-[10px] tracking-widest uppercase text-[#859490] font-bold">EDDIE SYSTEM</p><h2 className="text-2xl font-semibold mt-2 text-[#dde4e1]">{title}</h2><p className="mt-3 text-sm text-[#859490]">{body}</p></div></main>;
  return <div className="min-h-screen flex bg-[#0e1513] text-[#dde4e1]"><Sidebar activeScreen={activeScreen} onSelectScreen={setActiveScreen} onOpenModal={setActiveModal} mobileOpen={mobileSidebarOpen} onCloseMobile={()=>setMobileSidebarOpen(false)}/><div className="flex-1 lg:ml-[252px] min-h-screen flex flex-col"><TopAppBar activeScreen={activeScreen} onSelectScreen={setActiveScreen} onToggleMobileMenu={()=>setMobileSidebarOpen(v=>!v)} isRealAudioActive={isRealAudioActive} onToggleRealAudio={toggleMic} onOpenAudioSettings={()=>setActiveModal('audio')} deviceRssi={edge.metrics.rssi??undefined} connectionState={edge.connectionState} dataMode={edge.dataMode} lastUpdate={edge.lastUpdate} error={edge.error}/>{activeScreen==='dashboard'?<LiveDashboard uptimeSeconds={uptimeSeconds} isListening={edge.isListening} onToggleListening={edge.toggleListening} onSimulateTrigger={edge.runDemo} onSendWhisperText={edge.sendWhisperText} currentStage={edge.pipelineStage} logs={edge.logs} onClearLogs={edge.clearLogs} transcripts={edge.transcripts} metrics={edge.metrics} isRealAudioActive={isRealAudioActive} realAudioLevel={realAudioLevel} dataMode={edge.dataMode} connectionState={edge.connectionState} privacyGateOpen={edge.privacyGateOpen} session={edge.session} sessionCount={edge.sessionCount} lastUpdate={edge.lastUpdate} hookError={edge.error} command={edge.command} commandState={edge.commandState} deviceState={edge.deviceState}/>:activeScreen==='benchmarks'?<Benchmarks/>:activeScreen==='devices'?placeholder('Devices','ESP32-S3 and connected smart-home devices will appear here. The light command path is already wired through the WebSocket layer.'):activeScreen==='activity'?placeholder('Activity','Voice transcripts, parsed intents and device acknowledgements will be grouped here.'):placeholder('Performance','KWS, Whisper, network and end-to-end latency metrics will be surfaced here.')}</div><Modals activeModal={activeModal} onClose={()=>setActiveModal(null)} logs={edge.logs} onClearLogs={edge.clearLogs} onDeploySuccess={edge.simulateDemoOta} dataMode={edge.dataMode}/></div>;
}
