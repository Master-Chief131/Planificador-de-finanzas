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
  income: z.number().describe('The user\'s bi-weekly income.'),
  cards: z.array(
    z.object({
      name: z.string().describe('The name of the card (e.g., Banco General, Punto Pago, Credito).'),
      limit: z.number().describe('The credit limit of the card.'),
      dueDate: z.string().describe('The due date of the card (e.g., MM/DD).'),
      balance: z.number().describe('The current balance of the card.'),
    })
  ).describe('An array of the user\'s registered cards with their limits, due dates and balances.'),
  expenses: z.array(
    z.object({
      category: z.string().describe('The category of the expense (e.g., subscriptions, supermarket, transport).'),
      amount: z.number().describe('The amount spent in that category.'),
    })
  ).describe('An array of the user\'s expenses in various categories.'),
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
  prompt: `You are a personal finance advisor. Analyze the user's cards, expenses, and income, and provide a recommendation on how much money to transfer to each card to optimize payments and avoid interest.

  Consider the card limits, due dates, current balances, and spending categories.

  Income: {{income}}
  Cards: {{#each cards}}{{@index}}: Name: {{this.name}}, Limit: {{this.limit}}, Due Date: {{this.dueDate}}, Balance: {{this.balance}}{{/each}}
  Expenses: {{#each expenses}}{{@index}}: Category: {{this.category}}, Amount: {{this.amount}}{{/each}}

  Provide a recommendation for each card, including the card name, the recommended transfer amount, and the reason for the recommendation.
  Also, calculate and provide the amount of money available for personal spending or savings after considering the card payments.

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
