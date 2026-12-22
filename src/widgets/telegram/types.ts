export type TelegramKind = 'channel' | 'group' | 'user' | 'bot';

export interface TelegramMessage {
  id: string;
  text: string;
  url: string;
  date?: string;
  views?: string;
}

export interface TelegramWidgetData {
  url: string;
  handle?: string;
  name: string;
  description?: string;
  kind?: TelegramKind;
  subscribers?: number;
  online?: number;
  messages?: TelegramMessage[];
}
