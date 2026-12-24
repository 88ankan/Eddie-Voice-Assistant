import { useState, useEffect, useCallback, useRef } from 'react';
import { EdgeWakeSocket } from '../api/websocket';
import { ConnectionState, DataMode, PipelineStage, LiveMetrics, LogEntry, TranscriptEntry, ActivationSession, TelemetryEvent, CommandState } from '../types';

const DEMO_METRICS: LiveMetrics = {
  ramUsedKb: 184, ramMaxKb: 256, flashUsedKb: 420, cpuIdlePercent: 8.2, rssi: -47,
  keyword: 'Wake Up Eddie', confidence: 0.964, inferenceLatencyMs: 42, packetsStreamed: 37,
  networkLatencyMs: 120, asrLatencyMs: 421, totalLatencyMs: 583, falseActivationsPerHour: null,
};

export function useEdgeWake() {
  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [connectionState, setConnectionState] = useState<ConnectionState>('demo');
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>('listening');
  const [metrics, setMetrics] = useState<LiveMetrics>({ ...DEMO_METRICS });
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [session, setSession] = useState<ActivationSession | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(true);
  const [command, setCommand] = useState<string | null>(null);
  const [commandState, setCommandState] = useState<CommandState>('idle');
  const [deviceState, setDeviceState] = useState<'on' | 'off' | 'unknown'>('unknown');

  const socketRef = useRef<EdgeWakeSocket | null>(null);
  const demoSequenceRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sessionCountRef = useRef(0);

  const privacyGateOpen = pipelineStage === 'streaming' || pipelineStage === 'wake_detected';
  const getCurrentTime = useCallback(() => new Date().toTimeString().split(' ')[0], []);

  const addLog = useCallback((tag: LogEntry['tag'], message: string, type: LogEntry['type']) => {
    setLogs(prev => [...prev.slice(-99), { id: Math.random().toString(36).slice(2, 9), time: getCurrentTime(), tag, message, type }]);
  }, [getCurrentTime]);

  useEffect(() => {
    const wsUrl = import.meta.env.VITE_EDGEWAKE_WS_URL;
    if (!wsUrl) {
      setDataMode('demo'); setConnectionState('demo');
      addLog('SYS', 'Demo mode active — set VITE_EDGEWAKE_WS_URL for live control.', 'normal');
      addLog('KWS', 'Listener ready. Wake phrase: Wake Up Eddie.', 'primary');
      return;
    }

    setDataMode('live');
    const socket = new EdgeWakeSocket(wsUrl);
    socketRef.current = socket;
    socket.onStateChange = state => {
      setConnectionState(state);
      if (state === 'connected') { setError(null); addLog('SYS', 'EDDIE command/telemetry WebSocket connected.', 'normal'); }
      if (state === 'disconnected') addLog('SYS', 'WebSocket disconnected.', 'dim');
      if (state === 'error') { setError('WebSocket connection error'); addLog('SYS', 'WebSocket connection error.', 'error'); }
    };

    socket.onMessage = (event: TelemetryEvent) => {
      setLastUpdate(new Date());
      switch (event.type) {
        case 'device_state':
          setPipelineStage(event.state);
          addLog('SYS', `Device state: ${event.state}`, 'dim');
          break;
        case 'wake_detected': {
          const id = `#${String(sessionCountRef.current + 1).padStart(4, '0')}`;
          sessionCountRef.current += 1; setSessionCount(sessionCountRef.current);
          setPipelineStage('wake_detected'); setCommand(null); setCommandState('idle');
          setMetrics(p => ({ ...p, confidence: event.confidence, inferenceLatencyMs: event.inference_ms, keyword: event.keyword ?? 'Wake Up Eddie' }));
          setSession({ id, isLocalId: true, startedAt: new Date(), confidence: event.confidence, inferenceMs: event.inference_ms, packetsStreamed: 0, transcript: null, asrMs: null, totalMs: null, finalState: 'wake_detected' });
          addLog('KWS', `Wake detected: ${(event.confidence * 100).toFixed(1)}% in ${event.inference_ms}ms`, 'secondary');
          break;
        }
        case 'stream_started':
          setPipelineStage('streaming'); setMetrics(p => ({ ...p, packetsStreamed: event.packet_count }));
          setSession(p => p ? ({ ...p, packetsStreamed: event.packet_count, finalState: 'streaming' }) : p);
          addLog('AUDIO', `Audio stream started: ${event.packet_count} packets.`, 'primary'); break;
        case 'metrics':
          setMetrics(p => ({ ...p, ramUsedKb: event.ram_kb, flashUsedKb: event.flash_kb ?? p.flashUsedKb, cpuIdlePercent: event.cpu_pct, rssi: event.rssi ?? p.rssi })); break;
        case 'asr_partial':
          setPipelineStage('transcribing'); setSession(p => p ? ({ ...p, transcript: event.text, finalState: 'transcribing' }) : p);
          addLog('ASR', `Partial: "${event.text}"`, 'dim'); break;
        case 'asr_final':
          setPipelineStage('transcribing'); setMetrics(p => ({ ...p, asrLatencyMs: event.asr_ms }));
          setSession(p => p ? ({ ...p, transcript: event.text, asrMs: event.asr_ms, finalState: 'transcribing' }) : p);
          setTranscripts(p => [{ id: crypto.randomUUID?.() ?? Math.random().toString(36), time: getCurrentTime(), text: event.text, status: 'complete', confidence: session?.confidence ?? metrics.confidence }, ...p.slice(0, 9)]);
          addLog('ASR', `Final transcript: "${event.text}" (${event.asr_ms}ms)`, 'normal');
          // The backend may parse the transcript and return command_result on the same socket.
          break;
        case 'command_state':
          setCommand(event.command); setCommandState(event.state); setPipelineStage(event.state === 'recognized' ? 'command_parsed' : event.state === 'executing' ? 'executing' : event.state === 'success' ? 'complete' : 'error');
          setSession(p => p ? ({ ...p, command: event.command, commandState: event.state, finalState: event.state === 'success' ? 'complete' : event.state === 'failed' ? 'error' : p.finalState }) : p);
          addLog('CMD', `Command ${event.state}: ${event.command}`, event.state === 'failed' ? 'error' : 'primary'); break;
        case 'command_result':
          setCommand(event.command); setCommandState(event.success ? 'success' : 'failed');
          setPipelineStage(event.success ? 'complete' : 'error'); setError(event.success ? null : event.error ?? 'Command failed');
          setSession(p => p ? ({ ...p, command: event.command, commandState: event.success ? 'success' : 'failed', finalState: event.success ? 'complete' : 'error', completedAt: new Date(), errorMessage: event.error }) : p);
          addLog('CMD', event.success ? `Command executed: ${event.command}` : `Command rejected: ${event.error ?? 'unknown error'}`, event.success ? 'secondary' : 'error'); break;
        case 'device_result':
          if (event.device === 'light' && event.success) setDeviceState(event.state === 'on' ? 'on' : 'off');
          addLog('ESP32', `${event.device}: ${event.state}${event.message ? ` — ${event.message}` : ''}`, event.success ? 'secondary' : 'error'); break;
        case 'error':
          setPipelineStage('error'); setCommandState('failed'); setError(`[${event.code}] ${event.message}`);
          setSession(p => p ? ({ ...p, finalState: 'error', errorCode: event.code, errorMessage: event.message, completedAt: new Date() }) : p);
          addLog('SYS', `Error: [${event.code}] ${event.message}`, 'error'); break;
      }
    };
    socket.connect();
    return () => socket.disconnect();
  }, [addLog]);

  const clearDemoSequence = useCallback(() => { demoSequenceRef.current.forEach(clearTimeout); demoSequenceRef.current = []; }, []);

  const runDemo = useCallback((customTranscript?: string) => {
    if (dataMode !== 'demo' || !isListening) return;
    clearDemoSequence(); setError(null); setCommand(null); setCommandState('idle');
    sessionCountRef.current += 1; setSessionCount(sessionCountRef.current);
    const text = customTranscript || 'Turn on the lamp';
    const started = new Date(); const id = `#${String(sessionCountRef.current).padStart(4, '0')}`;
    setMetrics({ ...DEMO_METRICS }); setLastUpdate(started);
    setSession({ id, isLocalId: true, startedAt: started, confidence: DEMO_METRICS.confidence, inferenceMs: 42, packetsStreamed: 0, transcript: null, asrMs: null, totalMs: null, finalState: 'wake_detected' });
    setPipelineStage('wake_detected'); addLog('KWS', 'Wake detected: Wake Up Eddie (96.4%)', 'secondary');
    demoSequenceRef.current.push(setTimeout(() => { setPipelineStage('streaming'); setSession(p => p ? ({ ...p, packetsStreamed: 37, finalState: 'streaming' }) : p); addLog('AUDIO', 'Audio stream started: 37 packets.', 'primary'); }, 450));
    demoSequenceRef.current.push(setTimeout(() => { setPipelineStage('transcribing'); setSession(p => p ? ({ ...p, transcript: text, finalState: 'transcribing' }) : p); addLog('ASR', `Final transcript: "${text}"`, 'normal'); }, 950));
    demoSequenceRef.current.push(setTimeout(() => {
      const normalized = text.toLowerCase();
      const isOn = /turn on|switch on/.test(normalized) && /light|lamp/.test(normalized);
      const isOff = /turn off|switch off/.test(normalized) && /light|lamp/.test(normalized);
      const cmd = isOn ? 'light_on' : isOff ? 'light_off' : 'unknown';
      setCommand(cmd); setCommandState(cmd === 'unknown' ? 'failed' : 'recognized'); setPipelineStage(cmd === 'unknown' ? 'error' : 'command_parsed');
      addLog('CMD', `Parsed intent: ${cmd}`, cmd === 'unknown' ? 'error' : 'primary');
      setSession(p => p ? ({ ...p, transcript: text, asrMs: 421, command: cmd, commandState: cmd === 'unknown' ? 'failed' : 'recognized', finalState: cmd === 'unknown' ? 'error' : 'command_parsed' }) : p);
    }, 1450));
    demoSequenceRef.current.push(setTimeout(() => {
      const normalized = text.toLowerCase(); const on = /turn on|switch on/.test(normalized) && /light|lamp/.test(normalized); const off = /turn off|switch off/.test(normalized) && /light|lamp/.test(normalized);
      if (!on && !off) return;
      setPipelineStage('executing'); setCommandState('executing'); addLog('ESP32', `Sending ${on ? 'light_on' : 'light_off'} to ESP32-S3.`, 'primary');
    }, 1850));
    demoSequenceRef.current.push(setTimeout(() => {
      const normalized = text.toLowerCase(); const on = /turn on|switch on/.test(normalized) && /light|lamp/.test(normalized); const off = /turn off|switch off/.test(normalized) && /light|lamp/.test(normalized);
      if (!on && !off) return;
      setDeviceState(on ? 'on' : 'off'); setCommandState('success'); setPipelineStage('complete'); setCommand(on ? 'light_on' : 'light_off');
      setSession(p => p ? ({ ...p, command: on ? 'light_on' : 'light_off', commandState: 'success', finalState: 'complete', completedAt: new Date(), totalMs: 583 }) : p);
      setMetrics(p => ({ ...p, totalLatencyMs: 583 })); addLog('ESP32', `Light state confirmed: ${on ? 'ON' : 'OFF'}.`, 'secondary');
    }, 2350));
    demoSequenceRef.current.push(setTimeout(() => { if (pipelineStage !== 'error') setPipelineStage('listening'); }, 3600));
  }, [dataMode, isListening, clearDemoSequence, addLog, pipelineStage]);

  const sendWhisperText = useCallback((text: string) => {
    if (!text.trim()) return false;
    if (dataMode === 'demo') { runDemo(text); return true; }
    const sent = socketRef.current?.sendWhisperText(text) ?? false;
    if (!sent) { setError('Live WebSocket is not connected.'); addLog('CMD', 'Could not send Whisper text to backend.', 'error'); }
    return sent;
  }, [dataMode, runDemo, addLog]);

  const stopDemo = useCallback(() => { clearDemoSequence(); setPipelineStage('listening'); setCommandState('idle'); }, [clearDemoSequence]);
  const toggleListening = useCallback(() => setIsListening(p => !p), []);
  const simulateDemoOta = useCallback(() => addLog('SYS', 'Demo OTA update simulated.', 'primary'), [addLog]);

  return { connectionState, dataMode, pipelineStage, metrics, transcripts, logs, privacyGateOpen, session, sessionCount, lastUpdate, error, runDemo, stopDemo, toggleListening, isListening, addLog, simulateDemoOta, clearLogs: () => setLogs([]), command, commandState, deviceState, sendWhisperText };
}
