import {z} from 'genkit';

export const RecommendExtraExpenseDateInputSchema = z.object({
  income: z.number().describe("The user's bi-weekly income."),
  cards: z.array(
    z.object({
      name: z.string().describe('The name of the card.'),
      type: z.enum(['credit', 'debit']).describe('The type of the card.'),
      balance: z.number().describe('The current balance of the card.'),
      limit: z.number().optional().describe('The credit limit of the card (if applicable).'),
    })
  ).describe("An array of the user's registered cards."),
  expenses: z.array(
    z.object({
      category: z.string().describe('The category of the expense.'),
      amount: z.number().describe('The amount of the expense.'),
      paymentDate: z.string().describe('The payment date of the expense (ISO 8601 format).'),
      recurrence: z.enum(['unique', 'bi-weekly', 'monthly']).describe('The recurrence of the expense.'),
    })
  ).describe("An array of the user's planned expenses for the current month."),
  extraExpense: z.object({
    description: z.string().describe('The description of the extra expense.'),
    amount: z.number().describe('The amount of the extra expense.'),
  }),
  currentDate: z.string().describe('The current date (ISO 8601 format).'),
});
export type RecommendExtraExpenseDateInput = z.infer<typeof RecommendExtraExpenseDateInputSchema>;

export const RecommendExtraExpenseDateOutputSchema = z.object({
    recommendedDate: z.string().describe("The recommended date or date range to make the expense (e.g., 'DD/MM/YYYY' or 'Después del DD/MM')."),
    reason: z.string().describe("The reason for the recommendation, explaining why it's a good time to make the expense."),
});
export type RecommendExtraExpenseDateOutput = z.infer<typeof RecommendExtraExpenseDateOutputSchema>;
