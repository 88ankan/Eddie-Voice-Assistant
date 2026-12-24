export type ActiveScreen = 'dashboard' | 'devices' | 'activity' | 'performance' | 'benchmarks';

export type PipelineStage =
  | 'listening'
  | 'wake_detected'
  | 'streaming'
  | 'transcribing'
  | 'command_parsed'
  | 'executing'
  | 'complete'
  | 'error';

export type DataMode = 'live' | 'demo';
export type ConnectionState = 'connected' | 'connecting' | 'disconnected' | 'error' | 'demo';
export type CommandState = 'idle' | 'recognized' | 'executing' | 'success' | 'failed';

export interface LogEntry {
  id: string;
  time: string;
  tag: 'SYS' | 'KWS' | 'ASR' | 'AUDIO' | 'CMD' | 'ESP32';
  message: string;
  type: 'dim' | 'normal' | 'primary' | 'secondary' | 'pending' | 'error';
}

export interface TranscriptEntry {
  id: string;
  time: string;
  text: string;
  status: 'streaming' | 'complete';
  confidence: number;
  isDemo?: boolean;
  command?: string;
}

export interface LiveMetrics {
  ramUsedKb: number;
  ramMaxKb: number;
  flashUsedKb: number | null;
  cpuIdlePercent: number;
  rssi: number | null;
  keyword: string;
  confidence: number;
  inferenceLatencyMs: number;
  packetsStreamed: number;
  networkLatencyMs: number | null;
  asrLatencyMs: number | null;
  totalLatencyMs: number | null;
  falseActivationsPerHour: number | null;
}

export interface ActivationSession {
  id: string;
  isLocalId: true;
  startedAt: Date;
  completedAt?: Date;
  confidence: number | null;
  inferenceMs: number | null;
  packetsStreamed: number;
  transcript: string | null;
  asrMs: number | null;
  totalMs: number | null;
  finalState: PipelineStage;
  command?: string | null;
  commandState?: CommandState;
  errorCode?: string;
  errorMessage?: string;
}

export interface BenchmarkTelemetryRow {
  id: string;
  metric: string;
  target: string;
  latestResult: string | null;
  status: 'Pass' | 'Warning' | 'Fail' | 'NOT_MEASURED';
  notes: string;
}

export interface NoiseEnvironment {
  id: string;
  title: string;
  icon: string;
  oneMeterAccuracy: number | null;
  threeMeterAccuracy: number | null;
  accentColor: 'secondary' | 'primary' | 'tertiary' | 'error';
}

export interface HardwareConfig {
  chipset: string;
  dspCore: string;
  audioFrontend: string;
  sampleRateHz: number;
  bitDepth: number;
  quantization: string;
  vadSensitivity: number;
  beamforming: boolean;
}

export interface DeviceStateEvent { type: 'device_state'; state: PipelineStage; }
export interface WakeDetectedEvent { type: 'wake_detected'; confidence: number; inference_ms: number; keyword?: string; }
export interface StreamStartedEvent { type: 'stream_started'; packet_count: number; }
export interface MetricsEvent { type: 'metrics'; ram_kb: number; flash_kb?: number; cpu_pct: number; rssi?: number; }
export interface AsrPartialEvent { type: 'asr_partial'; text: string; }
export interface AsrFinalEvent { type: 'asr_final'; text: string; asr_ms: number; }
export interface CommandResultEvent {
  type: 'command_result';
  text: string;
  command: string;
  success: boolean;
  error?: string;
}
export interface CommandStateEvent {
  type: 'command_state';
  command: string;
  state: 'recognized' | 'executing' | 'success' | 'failed';
  device?: string;
  error?: string;
}
export interface DeviceResultEvent {
  type: 'device_result';
  device: string;
  state: string;
  success: boolean;
  message?: string;
}
export interface TelemetryErrorEvent { type: 'error'; code: string; message: string; }

export type TelemetryEvent =
  | DeviceStateEvent
  | WakeDetectedEvent
  | StreamStartedEvent
  | MetricsEvent
  | AsrPartialEvent
  | AsrFinalEvent
  | CommandResultEvent
  | CommandStateEvent
  | DeviceResultEvent
  | TelemetryErrorEvent;
