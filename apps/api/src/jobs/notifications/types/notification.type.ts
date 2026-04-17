export interface OverdueEvent {
  userId: string;
  phone: string;
  amount: number;
  channel: 'SMS' | 'Whatsapp'
}
