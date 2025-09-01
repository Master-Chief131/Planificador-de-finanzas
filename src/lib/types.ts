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
  amount: number;
  paymentDate?: string; // Optional, for subscriptions
  cardId: string;
  fortnight: 'first' | 'second';
}
