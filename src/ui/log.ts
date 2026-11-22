import type { OutgoingEvent } from '../core/types';

/** Where the shell writes every outgoing event. Type only. */
export interface LogSink {
  append(event: OutgoingEvent): void;
}
