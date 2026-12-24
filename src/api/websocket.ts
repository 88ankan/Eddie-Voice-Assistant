import { TelemetryEvent } from '../types';

export class EdgeWakeSocket {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private intentionallyClosed = false;

  public onMessage?: (event: TelemetryEvent) => void;
  public onStateChange?: (state: 'connected' | 'connecting' | 'disconnected' | 'error') => void;

  constructor(url: string) { this.url = url; }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.intentionallyClosed = false;
    this.notifyState('connecting');
    try {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => { this.reconnectAttempts = 0; this.notifyState('connected'); };
      this.ws.onmessage = (event) => {
        try { this.onMessage?.(JSON.parse(event.data) as TelemetryEvent); }
        catch { this.onMessage?.({ type: 'error', code: 'MALFORMED_JSON', message: 'Failed to parse WebSocket message' }); }
      };
      this.ws.onclose = () => {
        this.ws = null;
        if (!this.intentionallyClosed) this.handleReconnect(); else this.notifyState('disconnected');
      };
      this.ws.onerror = () => this.notifyState('error');
    } catch { this.handleReconnect(); }
  }

  public send(data: unknown): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(data));
    return true;
  }

  public sendWhisperText(text: string): boolean {
    return this.send({ type: 'whisper_text', text });
  }

  public disconnect() {
    this.intentionallyClosed = true;
    if (this.reconnectTimeoutId) clearTimeout(this.reconnectTimeoutId);
    this.reconnectTimeoutId = null;
    this.ws?.close();
    this.ws = null;
    this.notifyState('disconnected');
  }

  private handleReconnect() {
    if (this.intentionallyClosed) return;
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const backoffMs = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
      this.notifyState('connecting');
      this.reconnectTimeoutId = setTimeout(() => this.connect(), backoffMs);
    } else this.notifyState('error');
  }

  private notifyState(state: 'connected' | 'connecting' | 'disconnected' | 'error') { this.onStateChange?.(state); }
}
