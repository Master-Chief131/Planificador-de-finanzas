'use server';
/**
 * @fileOverview Recommends the best date to make an extra expense based on the user's financial situation.
 *
 * - recommendExtraExpenseDate - A function that handles the recommendation process.
 * - RecommendExtraExpenseDateInput - The input type for the recommendExtraExpenseDate function.
 * - RecommendExtraExpenseDateOutput - The return type for the recommendExtraExpenseDate function.
 */

import {ai} from '@/ai/genkit';
import {
  RecommendExtraExpenseDateInputSchema,
  RecommendExtraExpenseDateOutputSchema,
  type RecommendExtraExpenseDateInput,
  type RecommendExtraExpenseDateOutput
} from '@/ai/schemas';


export async function recommendExtraExpenseDate(input: RecommendExtraExpenseDateInput): Promise<RecommendExtraExpenseDateOutput> {
  return recommendExtraExpenseDateFlow(input);
}

const prompt = ai.definePrompt({
  name: 'recommendExtraExpenseDatePrompt',
  input: {schema: RecommendExtraExpenseDateInputSchema},
  output: {schema: RecommendExtraExpenseDateOutputSchema},
  prompt: `You are a personal finance advisor from Panama. Your goal is to help the user decide the best moment to make an unplanned expense without compromising their financial stability for the month.

Analyze the user's bi-weekly income, their existing expenses (including recurrence and payment dates), and their current card balances. The user receives their income on the 15th and the last day of each month. Today's date is {{currentDate}}.

Based on this financial overview, recommend the best possible date or date range to make the '{{extraExpense.description}}' expense of {{extraExpense.amount}}.

Your recommendation should be in Spanish and must consider:
1.  The user's cash flow: Suggest a date when they have more liquidity (e.g., right after receiving their salary).
2.  Upcoming payments: Avoid dates close to important or large recurring payments.
3.  The two fortnights of the month (1-15 and 16-end of month).

Provide a concise and clear reason for your recommendation. For example: "Te recomiendo hacer esta compra después del 15/MM, ya que habrás recibido tu pago de la primera quincena y tendrás mayor liquidez."

User's financial data:
- Bi-weekly Income: {{income}}
- Today's Date: {{currentDate}}
- Proposed Extra Expense: {{extraExpense.description}} for {{extraExpense.amount}}
- Cards:
{{#each cards}}
  - Name: {{this.name}} ({{this.type}}), Balance/Debt: {{this.balance}}
{{/each}}
- Planned Expenses:
{{#each expenses}}
  - {{this.category}}: {{this.amount}} on {{this.paymentDate}} ({{this.recurrence}})
{{/each}}

Please provide your recommendation now.
{{output}}
`,
});

const recommendExtraExpenseDateFlow = ai.defineFlow(
  {
    name: 'recommendExtraExpenseDateFlow',
    inputSchema: RecommendExtraExpenseDateInputSchema,
    outputSchema: RecommendExtraExpenseDateOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
