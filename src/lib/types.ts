export interface Card {
  id: string;
  name: string;
  limit: number;
  dueDate: string;
  balance: number;
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
}
