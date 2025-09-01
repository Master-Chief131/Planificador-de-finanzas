'use server';
/**
 * @fileOverview Analyzes user's registered cards, their due dates, spending categories and provides a recommendation on how much money to transfer to each card.
 *
 * - analyzeAndRecommendCardPayments - A function that handles the card payment analysis and recommendation process.
 * - AnalyzeAndRecommendCardPaymentsInput - The input type for the analyzeAndRecommendCardPayments function.
 * - AnalyzeAndRecommendCardPaymentsOutput - The return type for the analyzeAndRecommendCardPayments function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeAndRecommendCardPaymentsInputSchema = z.object({
  income: z.number().describe("The user's bi-weekly income."),
  cards: z.array(
    z.object({
      name: z.string().describe('The name of the card (e.g., Banco General, Punto Pago, Credito).'),
      limit: z.number().describe('The credit limit of the card.'),
      dueDate: z.string().describe('The due date of the card (e.g., MM/DD).'),
      balance: z.number().describe('The current balance of the card.'),
    })
  ).describe("An array of the user's registered credit cards with their limits, due dates and balances."),
  expenses: z.array(
    z.object({
      category: z.string().describe('The category of the expense (e.g., Suscripción, Supermercado, Transporte, Celular, Wifi, Préstamo).'),
      amount: z.number().describe('The amount spent in that category.'),
    })
  ).describe("An array of the user's expenses for the current fortnight in various categories. Some expenses can be bi-weekly and should be considered for payment distribution."),
});
export type AnalyzeAndRecommendCardPaymentsInput = z.infer<typeof AnalyzeAndRecommendCardPaymentsInputSchema>;

const AnalyzeAndRecommendCardPaymentsOutputSchema = z.object({
  recommendations: z.array(
    z.object({
      cardName: z.string().describe('The name of the card.'),
      transferAmount: z.number().describe('The recommended amount to transfer to the card.'),
      reason: z.string().describe('The reason for the recommended transfer amount.'),
    })
  ).describe('An array of recommendations for each card.'),
  availableForSpending: z.number().describe('The amount of money available for personal spending or savings.'),
});
export type AnalyzeAndRecommendCardPaymentsOutput = z.infer<typeof AnalyzeAndRecommendCardPaymentsOutputSchema>;

export async function analyzeAndRecommendCardPayments(input: AnalyzeAndRecommendCardPaymentsInput): Promise<AnalyzeAndRecommendCardPaymentsOutput> {
  return analyzeAndRecommendCardPaymentsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeAndRecommendCardPaymentsPrompt',
  input: {schema: AnalyzeAndRecommendCardPaymentsInputSchema},
  output: {schema: AnalyzeAndRecommendCardPaymentsOutputSchema},
  prompt: `You are a personal finance advisor from Panama. Analyze the user's credit cards, their expenses for the fortnight, and their bi-weekly income. Provide a recommendation on how much money to transfer to each credit card to optimize payments and avoid interest. Your recommendations must be in Spanish.

  The main goal is to cover the current balance of credit cards, considering the new expenses of the fortnight. Prioritize cards that are closer to their limit or have a higher balance. Some expenses are marked as 'bi-weekly' and their cost should be considered in planning even if paid in a different fortnight.

  User's financial data:
  - Bi-weekly Income: {{income}}
  - Credit Cards:
  {{#each cards}}
    - Name: {{this.name}}
      Limit: {{this.limit}}
      Due Date: {{this.dueDate}}
      Current Balance (including this fortnight's expenses): {{this.balance}}
  {{/each}}
  - Expenses for this Fortnight:
  {{#each expenses}}
    - Category: {{this.category}}, Amount: {{this.amount}}
  {{/each}}

  Based on this, provide:
  1. A list of recommendations for how much to pay on each credit card. The reason should be concise and clear (e.g., "Para cubrir el saldo y evitar intereses.").
  2. The final amount of money available for personal spending or savings after all recommended card payments are made from the bi-weekly income.

  Do not invent expenses or cards. Only use the data provided.
  {{output}}
`,
});

const analyzeAndRecommendCardPaymentsFlow = ai.defineFlow(
  {
    name: 'analyzeAndRecommendCardPaymentsFlow',
    inputSchema: AnalyzeAndRecommendCardPaymentsInputSchema,
    outputSchema: AnalyzeAndRecommendCardPaymentsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

