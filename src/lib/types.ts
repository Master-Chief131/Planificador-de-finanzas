export type CardType = 'credit' | 'debit';

export interface Card {
  id: string;
  name: string;
  type: CardType;
  limit?: number; // Optional, for credit cards
  dueDate?: string; // Optional, for credit cards
  balance: number; // Balance for both
}

export interface Expense {
  id:string;
  category: string;
  description: string;
  amount: number;
  paymentDate: Date;
  cardId: string;
  fortnight: 'first' | 'second';
  recurrence: 'unique' | 'bi-weekly' | 'monthly';
}
